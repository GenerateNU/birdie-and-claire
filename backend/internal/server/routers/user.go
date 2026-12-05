package routers

import (
	"net/http"

	"birdie-and-claire/internal/controllers"
	"birdie-and-claire/internal/services"
	"birdie-and-claire/internal/types"

	"github.com/danielgtaylor/huma/v2"
)

func UserRoutes(api huma.API, params types.RouteParams) {
	service := services.NewUserService(params.ServiceParams.Repository)
	controller := controllers.NewUserController(service)

	// Registered before /users/{id}: Fiber matches in registration order, so {id} would capture "me".
	huma.Register(api, huma.Operation{
		OperationID: "get-current-user",
		Method:      http.MethodGet,
		Path:        "/api/v1/users/me",
		Summary:     "Get the caller's user",
		Tags:        []string{"users"},
	}, controller.GetUser)

	huma.Register(api, huma.Operation{
		OperationID:   "create-current-user",
		Method:        http.MethodPost,
		Path:          "/api/v1/users/me",
		DefaultStatus: http.StatusCreated,
		Summary:       "Create the caller's user",
		Tags:          []string{"users"},
	}, controller.CreateUser)

	huma.Register(api, huma.Operation{
		OperationID: "replace-current-user-style-preferences",
		Method:      http.MethodPut,
		Path:        "/api/v1/users/me/style-preferences",
		Summary:     "Replace the caller's style preferences",
		Tags:        []string{"users"},
	}, controller.ReplaceStylePreferences)

	huma.Register(api, huma.Operation{
		OperationID: "get-user",
		Method:      http.MethodGet,
		Path:        "/api/v1/users/{id}",
		Summary:     "Get a user",
		Tags:        []string{"users"},
	}, controller.GetUserByID)
}
