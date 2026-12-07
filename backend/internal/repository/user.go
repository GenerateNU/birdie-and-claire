package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"birdie-and-claire/internal/errs"
	"birdie-and-claire/internal/models"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"
)

const uniqueViolation = "23505"

// UserRepository owns the users table.
type UserRepository interface {
	CreateUser(ctx context.Context, id uuid.UUID, firstName, lastName string) (models.User, error)
	GetByID(ctx context.Context, id uuid.UUID) (models.User, error)
	ReplaceStylePreferences(ctx context.Context, id uuid.UUID, preferences models.StylePreferences) (models.User, error)
}

type userRepository struct {
	db *sql.DB
}

func NewUserRepository(database *sql.DB) UserRepository {
	return &userRepository{db: database}
}

func (r *userRepository) CreateUser(ctx context.Context, id uuid.UUID, firstName, lastName string) (models.User, error) {
	var user models.User
	err := r.db.QueryRowContext(ctx, `
		INSERT INTO users (id, first_name, last_name)
		VALUES ($1, $2, $3)
		RETURNING id, first_name, last_name
	`, id, firstName, lastName).Scan(&user.ID, &user.FirstName, &user.LastName)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == uniqueViolation {
		return models.User{}, fmt.Errorf("create user %s: %w", id, errs.ErrDuplicate)
	}
	if err != nil {
		return models.User{}, fmt.Errorf("create user %s: %w", id, err)
	}
	return user, nil
}

func (r *userRepository) GetByID(ctx context.Context, id uuid.UUID) (models.User, error) {
	var user models.User
	err := r.db.QueryRowContext(ctx, `
		SELECT id, first_name, last_name, style_preferences
		FROM users
		WHERE id = $1
	`, id).Scan(&user.ID, &user.FirstName, &user.LastName, &user.StylePreferences)
	if errors.Is(err, sql.ErrNoRows) {
		return models.User{}, errs.ErrNotFound
	}
	if err != nil {
		return models.User{}, fmt.Errorf("get user %s: %w", id, err)
	}
	return user, nil
}

func (r *userRepository) ReplaceStylePreferences(ctx context.Context, id uuid.UUID, preferences models.StylePreferences) (models.User, error) {
	var user models.User
	err := r.db.QueryRowContext(ctx, `
		UPDATE users
		SET style_preferences = $1::jsonb, updated_at = now()
		WHERE id = $2
		RETURNING id, first_name, last_name, style_preferences
	`, preferences, id).Scan(&user.ID, &user.FirstName, &user.LastName, &user.StylePreferences)
	if errors.Is(err, sql.ErrNoRows) {
		return models.User{}, errs.ErrNotFound
	}
	if err != nil {
		return models.User{}, fmt.Errorf("replace style preferences for user %s: %w", id, err)
	}
	return user, nil
}
