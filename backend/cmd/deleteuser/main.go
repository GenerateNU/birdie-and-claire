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

	// The listing and the prompt run outside a transaction, so no connection sits idle in one while
	// the operator reads and types.
	accounts, err := listAccounts(ctx, db, email)
	if err != nil {
		return err
	}
	if len(accounts) == 0 {
		_, _ = fmt.Printf("no account is registered to %s\n", email)
		return nil
	}

	_, _ = fmt.Printf("accounts registered to %s:\n", email)
	ids := make([]string, 0, len(accounts))
	for _, account := range accounts {
		_, _ = fmt.Printf("  %s  created %s  %d outfits\n", account.id, account.createdAt.Format(time.DateOnly), account.outfitCount)
		ids = append(ids, account.id)
	}
	if !confirm("delete these accounts and everything they own? [y/N] ") {
		_, _ = fmt.Println("nothing deleted")
		return nil
	}

	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin transaction: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	if err := deleteAccounts(ctx, tx, ids); err != nil {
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
func listAccounts(ctx context.Context, db *sql.DB, email string) ([]account, error) {
	rows, err := db.QueryContext(ctx, `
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

// deleteAccounts removes exactly the accounts the operator confirmed, by id, so a sign-up that
// appeared after the listing is never touched. It removes outfits by hand because outfits.user_id
// has no ON DELETE. Deleting the users row cascades to collections, reactions, and owned products.
// Nothing links users to auth.users, so that goes last, and it must remove every confirmed
// account or the whole transaction rolls back.
func deleteAccounts(ctx context.Context, tx *sql.Tx, ids []string) error {
	statements := []string{
		`DELETE FROM outfits WHERE user_id = ANY($1::uuid[])`,
		`DELETE FROM users WHERE id = ANY($1::uuid[])`,
		`DELETE FROM auth.users WHERE id = ANY($1::uuid[])`,
	}
	for index, statement := range statements {
		result, err := tx.ExecContext(ctx, statement, ids)
		if err != nil {
			return fmt.Errorf("delete accounts %v: %w", ids, err)
		}
		if index < len(statements)-1 {
			continue
		}
		deleted, err := result.RowsAffected()
		if err != nil {
			return fmt.Errorf("count deleted accounts %v: %w", ids, err)
		}
		if int(deleted) != len(ids) {
			return fmt.Errorf("deleted %d of %d confirmed accounts, so nothing was deleted", deleted, len(ids))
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
