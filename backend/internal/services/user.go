package services

import (
	"context"

	"birdie-and-claire/internal/auth"
	"birdie-and-claire/internal/log"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"

	"github.com/google/uuid"
)

type UserService interface {
	GetUser(ctx context.Context) (models.CurrentUserResponse, error)
	GetUserByID(ctx context.Context, id uuid.UUID) (models.UserResponse, error)
	CreateUser(ctx context.Context, firstName, lastName string) (models.UserResponse, error)
	ReplaceStylePreferences(ctx context.Context, preferences models.StylePreferences) (models.CurrentUserResponse, error)
}

type userService struct {
	repo *repository.Repository
}

func NewUserService(repo *repository.Repository) UserService {
	return &userService{repo: repo}
}

func (s *userService) GetUser(ctx context.Context) (models.CurrentUserResponse, error) {
	user, err := s.repo.User.GetByID(ctx, auth.UserID(ctx))
	if err != nil {
		return models.CurrentUserResponse{}, err
	}
	return models.CurrentUserResponse{UserResponse: models.UserResponse{ID: user.ID, FirstName: user.FirstName, LastName: user.LastName}, StylePreferences: user.StylePreferences}, nil
}

func (s *userService) GetUserByID(ctx context.Context, id uuid.UUID) (models.UserResponse, error) {
	user, err := s.repo.User.GetByID(ctx, id)
	if err != nil {
		return models.UserResponse{}, err
	}
	return models.UserResponse{ID: user.ID, FirstName: user.FirstName, LastName: user.LastName}, nil
}

func (s *userService) CreateUser(ctx context.Context, firstName, lastName string) (models.UserResponse, error) {
	id := auth.UserID(ctx)
	user, err := s.repo.User.CreateUser(ctx, id, firstName, lastName)
	if err != nil {
		return models.UserResponse{}, err
	}
	log.Debug(ctx, "created user", "user", id)
	return models.UserResponse{ID: user.ID, FirstName: user.FirstName, LastName: user.LastName}, nil
}

func (s *userService) ReplaceStylePreferences(ctx context.Context, preferences models.StylePreferences) (models.CurrentUserResponse, error) {
	id := auth.UserID(ctx)
	user, err := s.repo.User.ReplaceStylePreferences(ctx, id, preferences)
	if err != nil {
		return models.CurrentUserResponse{}, err
	}
	return models.CurrentUserResponse{UserResponse: models.UserResponse{ID: user.ID, FirstName: user.FirstName, LastName: user.LastName}, StylePreferences: user.StylePreferences}, nil
}
