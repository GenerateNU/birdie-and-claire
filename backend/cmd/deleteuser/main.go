// Command deleteuser deletes every Supabase account registered to an email,
// along with the app data those accounts own. It runs from the host against
// the production database, which is also where auth.users lives.
package main

import (
	"bufio"
	"context"
	"database/sql"
	"errors"
	"fmt"
	"os"
	"strings"
	"time"

	"birdie-and-claire/internal/config"
	"birdie-and-claire/internal/database"
)

func main() {
	if err := run(); err != nil {
		_, _ = fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run() error {
	if len(os.Args) != 2 || strings.TrimSpace(os.Args[1]) == "" {
		return errors.New("usage: deleteuser <email>")
	}
	email := strings.TrimSpace(os.Args[1])

	dbCfg, err := config.LoadDatabase()
	if err != nil {
		return err
	}

	ctx := context.Background()
	db, err := database.Open(ctx, dbCfg)
	if err != nil {
		return err
	}
	defer func() { _ = db.Close() }()

	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin transaction: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	accounts, err := listAccounts(ctx, tx, email)
	if err != nil {
		return err
	}
	if len(accounts) == 0 {
		_, _ = fmt.Printf("no account is registered to %s\n", email)
		return nil
	}

	_, _ = fmt.Printf("accounts registered to %s:\n", email)
	for _, account := range accounts {
		_, _ = fmt.Printf("  %s  created %s  %d outfits\n", account.id, account.createdAt.Format(time.DateOnly), account.outfitCount)
	}
	if !confirm("delete these accounts and everything they own? [y/N] ") {
		_, _ = fmt.Println("nothing deleted")
		return nil
	}

	if err := deleteAccounts(ctx, tx, email); err != nil {
		return err
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit deletion: %w", err)
	}
	_, _ = fmt.Printf("deleted %d accounts\n", len(accounts))
	return nil
}

type account struct {
	id          string
	createdAt   time.Time
	outfitCount int
}

// listAccounts matches the email case-insensitively. Supabase lowercases
// emails it stores, but the person typing this one might not.
func listAccounts(ctx context.Context, tx *sql.Tx, email string) ([]account, error) {
	rows, err := tx.QueryContext(ctx, `
		SELECT auth_user.id, auth_user.created_at,
		       (SELECT count(*) FROM outfits WHERE outfits.user_id = auth_user.id)
		FROM auth.users AS auth_user
		WHERE lower(auth_user.email) = lower($1)
		ORDER BY auth_user.created_at, auth_user.id`, email)
	if err != nil {
		return nil, fmt.Errorf("list accounts for %s: %w", email, err)
	}
	defer func() { _ = rows.Close() }()

	var accounts []account
	for rows.Next() {
		var found account
		if err := rows.Scan(&found.id, &found.createdAt, &found.outfitCount); err != nil {
			return nil, fmt.Errorf("scan account for %s: %w", email, err)
		}
		accounts = append(accounts, found)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("list accounts for %s: %w", email, err)
	}
	return accounts, nil
}

// deleteAccounts removes outfits by hand because outfits.user_id has no
// ON DELETE. Deleting the users row cascades to collections, reactions, and
// owned products. Nothing links users to auth.users, so that goes last.
func deleteAccounts(ctx context.Context, tx *sql.Tx, email string) error {
	statements := []string{
		`DELETE FROM outfits WHERE user_id IN (SELECT id FROM auth.users WHERE lower(email) = lower($1))`,
		`DELETE FROM users WHERE id IN (SELECT id FROM auth.users WHERE lower(email) = lower($1))`,
		`DELETE FROM auth.users WHERE lower(email) = lower($1)`,
	}
	for _, statement := range statements {
		if _, err := tx.ExecContext(ctx, statement, email); err != nil {
			return fmt.Errorf("delete accounts for %s: %w", email, err)
		}
	}
	return nil
}

func confirm(prompt string) bool {
	_, _ = fmt.Print(prompt)
	answer, err := bufio.NewReader(os.Stdin).ReadString('\n')
	if err != nil {
		return false
	}
	return strings.EqualFold(strings.TrimSpace(answer), "y")
}
