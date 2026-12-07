package controllers

import (
	"context"
	"strings"

	"birdie-and-claire/internal/errs"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/services"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
)

type UserController struct {
	service services.UserService
}

func NewUserController(service services.UserService) *UserController {
	return &UserController{service: service}
}

type GetUserByIDInput struct {
	ID uuid.UUID `path:"id" doc:"User ID"`
}

type GetUserOutput struct {
	Body models.UserResponse
}

func (c *UserController) GetUserByID(ctx context.Context, input *GetUserByIDInput) (*GetUserOutput, error) {
	response, err := c.service.GetUserByID(ctx, input.ID)
	if err != nil {
		return nil, errs.ToHuma(ctx, err)
	}
	return &GetUserOutput{Body: response}, nil
}

type CurrentUserOutput struct {
	Body models.CurrentUserResponse
}

func (c *UserController) GetUser(ctx context.Context, _ *struct{}) (*CurrentUserOutput, error) {
	response, err := c.service.GetUser(ctx)
	if err != nil {
		return nil, errs.ToHuma(ctx, err)
	}
	return &CurrentUserOutput{Body: response}, nil
}

type CreateUserInput struct {
	Body struct {
		FirstName string `json:"first_name" required:"true" minLength:"1" maxLength:"100" pattern:"\\S" doc:"May be several words; leading and trailing whitespace is removed"`
		LastName  string `json:"last_name,omitempty" maxLength:"100" doc:"Leading and trailing whitespace is removed"`
	}
}

var _ huma.Resolver = (*CreateUserInput)(nil)

func (input *CreateUserInput) Resolve(huma.Context) []error {
	input.Body.FirstName = strings.TrimSpace(input.Body.FirstName)
	input.Body.LastName = strings.TrimSpace(input.Body.LastName)
	// Not a repeat of the pattern tag. Go's \S only knows ASCII whitespace, but TrimSpace also
	// removes Unicode spaces like U+00A0, so a name made of those passes the tag and trims to "".
	if input.Body.FirstName == "" {
		return []error{&huma.ErrorDetail{Location: "body.first_name", Message: "first_name must not be blank"}}
	}
	return nil
}

type CreateUserOutput struct {
	Body models.UserResponse
}

func (c *UserController) CreateUser(ctx context.Context, input *CreateUserInput) (*CreateUserOutput, error) {
	response, err := c.service.CreateUser(ctx, input.Body.FirstName, input.Body.LastName)
	if err != nil {
		return nil, errs.ToHuma(ctx, err)
	}
	return &CreateUserOutput{Body: response}, nil
}

type ReplaceStylePreferencesInput struct {
	Body models.StylePreferences
}

func (c *UserController) ReplaceStylePreferences(ctx context.Context, input *ReplaceStylePreferencesInput) (*CurrentUserOutput, error) {
	response, err := c.service.ReplaceStylePreferences(ctx, input.Body)
	if err != nil {
		return nil, errs.ToHuma(ctx, err)
	}
	return &CurrentUserOutput{Body: response}, nil
}
