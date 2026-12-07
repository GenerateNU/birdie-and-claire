package tests

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"birdie-and-claire/internal/config"
	"birdie-and-claire/internal/controllers"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/repository"
	"birdie-and-claire/internal/server"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/humatest"
	"github.com/google/uuid"
)

type userProbeInput struct {
	controllers.CreateUserInput
}

type userProbeOutput struct {
	Body struct {
		FirstName string `json:"first_name"`
		LastName  string `json:"last_name"`
	}
}

func userProbe(t *testing.T) humatest.TestAPI {
	t.Helper()

	_, api := humatest.New(t, server.APIConfig(&config.Configuration{}))
	huma.Register(api, huma.Operation{
		OperationID: "user-probe",
		Method:      http.MethodPost,
		Path:        "/probe",
	}, func(_ context.Context, input *userProbeInput) (*userProbeOutput, error) {
		output := &userProbeOutput{}
		output.Body.FirstName = input.Body.FirstName
		output.Body.LastName = input.Body.LastName
		return output, nil
	})

	return api
}

func TestCreateUserNames(t *testing.T) {
	tests := []struct {
		name          string
		body          map[string]any
		wantStatus    int
		wantFirstName string
		wantLastName  string
	}{
		{name: "empty first name", body: map[string]any{"first_name": ""}, wantStatus: http.StatusUnprocessableEntity},
		{name: "whitespace only first name", body: map[string]any{"first_name": "   "}, wantStatus: http.StatusUnprocessableEntity},
		{name: "non-breaking spaces only first name", body: map[string]any{"first_name": "\u00a0\u00a0"}, wantStatus: http.StatusUnprocessableEntity},
		{name: "missing first name", body: map[string]any{"last_name": "Smith"}, wantStatus: http.StatusUnprocessableEntity},
		{name: "first name only", body: map[string]any{"first_name": "Claire"}, wantStatus: http.StatusOK, wantFirstName: "Claire"},
		{name: "empty last name", body: map[string]any{"first_name": "Claire", "last_name": ""}, wantStatus: http.StatusOK, wantFirstName: "Claire"},
		{name: "whitespace only last name", body: map[string]any{"first_name": "Claire", "last_name": "   "}, wantStatus: http.StatusOK, wantFirstName: "Claire"},
		{name: "multi-word first name is kept whole", body: map[string]any{"first_name": "Mary Ann", "last_name": "Smith"}, wantStatus: http.StatusOK, wantFirstName: "Mary Ann", wantLastName: "Smith"},
		{name: "multi-word last name is kept whole", body: map[string]any{"first_name": "Julie", "last_name": "van der Berg"}, wantStatus: http.StatusOK, wantFirstName: "Julie", wantLastName: "van der Berg"},
		{name: "surrounding whitespace is trimmed", body: map[string]any{"first_name": "  Mary Ann  ", "last_name": "  Smith  "}, wantStatus: http.StatusOK, wantFirstName: "Mary Ann", wantLastName: "Smith"},
		{name: "maximum 100 characters", body: map[string]any{"first_name": strings.Repeat("n", 100), "last_name": strings.Repeat("n", 100)}, wantStatus: http.StatusOK, wantFirstName: strings.Repeat("n", 100), wantLastName: strings.Repeat("n", 100)},
		{name: "first name above maximum 101 characters", body: map[string]any{"first_name": strings.Repeat("n", 101)}, wantStatus: http.StatusUnprocessableEntity},
		{name: "last name above maximum 101 characters", body: map[string]any{"first_name": "Claire", "last_name": strings.Repeat("n", 101)}, wantStatus: http.StatusUnprocessableEntity},
		{name: "old name field", body: map[string]any{"name": "Claire"}, wantStatus: http.StatusUnprocessableEntity},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			response := userProbe(t).Post("/probe", test.body)
			if response.Code != test.wantStatus {
				t.Fatalf("status = %d, want %d: %s", response.Code, test.wantStatus, response.Body)
			}
			if test.wantStatus != http.StatusOK {
				return
			}

			var echoed userProbeOutput
			if err := json.Unmarshal(response.Body.Bytes(), &echoed.Body); err != nil {
				t.Fatalf("decode body %s: %v", response.Body, err)
			}
			if echoed.Body.FirstName != test.wantFirstName || echoed.Body.LastName != test.wantLastName {
				t.Fatalf("names = %q, %q, want %q, %q", echoed.Body.FirstName, echoed.Body.LastName, test.wantFirstName, test.wantLastName)
			}
		})
	}
}

func TestCreateUserStoresNamesAsGiven(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	users := repository.NewUserRepository(db)

	for _, test := range []struct{ firstName, lastName string }{{"Mary Ann", "Smith"}, {"Claire", ""}} {
		id := uuid.New()
		t.Cleanup(func() { _, _ = db.Exec(`DELETE FROM users WHERE id = $1`, id) })

		if _, err := users.CreateUser(ctx, id, test.firstName, test.lastName); err != nil {
			t.Fatalf("create user: %v", err)
		}
		stored, err := users.GetByID(ctx, id)
		if err != nil {
			t.Fatalf("get user: %v", err)
		}
		if stored.FirstName != test.firstName || stored.LastName != test.lastName {
			t.Fatalf("stored names = %q, %q, want %q, %q", stored.FirstName, stored.LastName, test.firstName, test.lastName)
		}
	}
}

// stylePreferencesProbe accepts what the replace-style-preferences route accepts.
func stylePreferencesProbe(t *testing.T) humatest.TestAPI {
	t.Helper()

	_, api := humatest.New(t)
	huma.Register(api, huma.Operation{
		OperationID: "style-preferences-probe",
		Method:      http.MethodPut,
		Path:        "/probe",
	}, func(_ context.Context, _ *controllers.ReplaceStylePreferencesInput) (*struct{}, error) {
		return &struct{}{}, nil
	})

	return api
}

// withField returns valid preferences with one field set to value.
func withField(field string, value any) map[string]any {
	preferences := map[string]any{"style": []string{}, "neckline": []string{}, "bottoms": []string{}, "shoes": []string{}, "include_one_pieces": true}
	preferences[field] = value
	return preferences
}

func TestReplaceStylePreferencesInput(t *testing.T) {
	tests := []struct {
		name       string
		body       map[string]any
		wantStatus int
	}{
		{name: "every field", body: withField("bottoms", []string{"pants", "skirt"}), wantStatus: http.StatusNoContent},
		{name: "one-pieces left out", body: withField("include_one_pieces", false), wantStatus: http.StatusNoContent},
		{name: "missing field", body: map[string]any{"style": []string{}, "neckline": []string{}, "bottoms": []string{}, "include_one_pieces": true}, wantStatus: http.StatusUnprocessableEntity},
		{name: "missing one-piece choice", body: map[string]any{"style": []string{}, "neckline": []string{}, "bottoms": []string{}, "shoes": []string{}}, wantStatus: http.StatusUnprocessableEntity},
		{name: "dress as a bottom", body: withField("bottoms", []string{"dress"}), wantStatus: http.StatusUnprocessableEntity},
		{name: "null field", body: withField("bottoms", nil), wantStatus: http.StatusUnprocessableEntity},
		{name: "unknown value", body: withField("neckline", []string{"plunging"}), wantStatus: http.StatusUnprocessableEntity},
		{name: "unknown style", body: withField("style", []string{"grunge"}), wantStatus: http.StatusUnprocessableEntity},
		{name: "known style", body: withField("style", []string{"colorful_electric"}), wantStatus: http.StatusNoContent},
		{name: "duplicate value", body: withField("shoes", []string{"heels", "heels"}), wantStatus: http.StatusUnprocessableEntity},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			response := stylePreferencesProbe(t).Put("/probe", test.body)
			if response.Code != test.wantStatus {
				t.Fatalf("status = %d, want %d: %s", response.Code, test.wantStatus, response.Body)
			}
		})
	}
}

func TestStylePreferencesValueKeepsEmptyLists(t *testing.T) {
	preferences := models.StylePreferences{Style: []string{"chic_avant_garde"}, Neckline: []string{}, Bottoms: []string{"pants"}, Shoes: []string{}}

	value, err := preferences.Value()
	if err != nil {
		t.Fatalf("value: %v", err)
	}
	want := `{"style":["chic_avant_garde"],"neckline":[],"bottoms":["pants"],"shoes":[],"include_one_pieces":false}`
	if value != want {
		t.Fatalf("value = %v, want %s", value, want)
	}
}
