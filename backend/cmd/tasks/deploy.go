package main

import (
	"errors"
	"flag"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// remoteDir is where the droplet keeps the source, .env, and basics images.
const remoteDir = "/opt/birdie-and-claire"

const remoteCompose = "docker compose -f deploy/docker-compose.yml --env-file .env"

func deploy(root string, args []string) error {
	if len(args) > 0 && args[0] == "basics" {
		return deployBasics(root, args[1:])
	}
	if len(args) != 0 {
		return errors.New("usage: deploy [basics --images <folder>]")
	}

	host, domain, err := deployTarget()
	if err != nil {
		return err
	}
	env, err := productionEnv(root)
	if err != nil {
		return err
	}

	_, _ = fmt.Println("copying the source to", host)
	err = pipe(tarCommand(root, "backend", "frontend", "deploy"),
		ssh(host, "set -e; mkdir -p "+remoteDir+"; cd "+remoteDir+"; rm -rf backend frontend deploy; tar -xzf -"))
	if err != nil {
		return err
	}

	copyEnv := ssh(host, "umask 077 && cat > "+remoteDir+"/.env")
	copyEnv.Stdin = strings.NewReader(env)
	if err := copyEnv.Run(); err != nil {
		return fmt.Errorf("copy .env: %w", err)
	}

	_, _ = fmt.Println("building and starting the stack")
	err = ssh(host, "cd "+remoteDir+" && "+remoteCompose+" up -d --build --remove-orphans && docker image prune -f").Run()
	if err != nil {
		return err
	}
	return waitForHealth(domain)
}

// deployBasics copies the basics' PNGs to the droplet and loads data/basics.json with them into the production
// database, uploading the images to S3_BUCKET. A rerun only touches basics whose name or image changed.
func deployBasics(root string, args []string) error {
	flags := flag.NewFlagSet("deploy basics", flag.ContinueOnError)
	flags.SetOutput(io.Discard)
	imagesDir := flags.String("images", "", "")
	if err := flags.Parse(args); err != nil || *imagesDir == "" || flags.NArg() != 0 {
		return errors.New("usage: mise run deploy:basics -- --images <folder>")
	}
	// mise runs this from backend/, so a relative folder is read from the repository root, where the README runs it.
	absoluteImagesDir := *imagesDir
	if !filepath.IsAbs(absoluteImagesDir) {
		absoluteImagesDir = filepath.Join(root, absoluteImagesDir)
	}
	if info, err := os.Stat(absoluteImagesDir); err != nil || !info.IsDir() {
		return fmt.Errorf("%s is not a folder", absoluteImagesDir)
	}
	host, _, err := deployTarget()
	if err != nil {
		return err
	}

	_, _ = fmt.Println("copying the images to", host)
	err = pipe(tarCommand(absoluteImagesDir, "."),
		ssh(host, "set -e; rm -rf "+remoteDir+"/basics-images; mkdir -p "+remoteDir+"/basics-images; tar -xzf - -C "+remoteDir+"/basics-images"))
	if err != nil {
		return err
	}

	// The image keeps the list at /data/basics.json, which the loader reads relative to its working directory.
	load := "cd " + remoteDir + " && " + remoteCompose + " run --rm --no-deps -v " + remoteDir +
		"/basics-images:/basics-images:ro --workdir / --entrypoint /basics api -images /basics-images"
	if err := ssh(host, load).Run(); err != nil {
		return err
	}
	_, _ = fmt.Println("loaded the basics")
	return nil
}

func deployTarget() (host, domain string, err error) {
	host, domain = os.Getenv("DEPLOY_HOST"), os.Getenv("DOMAIN")
	if host == "" || domain == "" {
		return "", "", errors.New("set DEPLOY_HOST and DOMAIN in .env")
	}
	return host, domain, nil
}

// productionEnv is .env as the droplet runs it: the file itself, which must already point at production, plus the
// DATABASE_URL the backend reads, assembled from DB_*.
func productionEnv(root string) (string, error) {
	contents, err := os.ReadFile(filepath.Join(root, ".env"))
	if err != nil {
		return "", fmt.Errorf("read .env: %w", err)
	}
	databaseURL, err := productionDatabaseURL()
	if err != nil {
		return "", err
	}
	// Single quotes stop Compose from expanding a $ in the password. Percent-encoding the two characters that would
	// break out of them leaves the URL meaning the same thing.
	quotable := strings.NewReplacer("'", "%27", "$", "%24").Replace(databaseURL)
	return strings.TrimRight(string(contents), "\n") + "\n\nDATABASE_URL='" + quotable + "'\n", nil
}

func ssh(host, script string) *exec.Cmd {
	cmd := exec.Command("ssh", host, script)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	return cmd
}

func tarCommand(dir string, paths ...string) *exec.Cmd {
	args := []string{"-czf", "-", "--no-xattrs", "--exclude=node_modules", "--exclude=dist", "--exclude=.venv", "--exclude=tmp", "--exclude=.DS_Store"}
	cmd := exec.Command("tar", append(args, paths...)...)
	cmd.Dir = dir
	// Stops macOS tar from adding ._ metadata files that Linux would extract as junk.
	cmd.Env = append(os.Environ(), "COPYFILE_DISABLE=1")
	cmd.Stderr = os.Stderr
	return cmd
}

// pipe runs from with its output feeding to, and fails if either does.
func pipe(from, to *exec.Cmd) error {
	stream, err := from.StdoutPipe()
	if err != nil {
		return err
	}
	to.Stdin = stream
	if err := from.Start(); err != nil {
		return err
	}
	toErr := to.Run()
	fromErr := from.Wait()
	return errors.Join(fromErr, toErr)
}

// waitForHealth polls the site's /health until it answers, which also proves Caddy has its certificate.
func waitForHealth(domain string) error {
	url := "https://" + domain + "/health"
	client := http.Client{Timeout: 5 * time.Second}
	deadline := time.Now().Add(3 * time.Minute)
	for time.Now().Before(deadline) {
		response, err := client.Get(url)
		if err == nil {
			_ = response.Body.Close()
			if response.StatusCode == http.StatusOK {
				_, _ = fmt.Println("live at https://" + domain)
				return nil
			}
		}
		time.Sleep(5 * time.Second)
	}
	return fmt.Errorf("%s did not answer within 3 minutes; check the logs with: ssh %s 'cd %s && %s logs'", url, os.Getenv("DEPLOY_HOST"), remoteDir, remoteCompose)
}
