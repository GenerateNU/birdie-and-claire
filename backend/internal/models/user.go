package models

import (
	"database/sql/driver"
	"encoding/json"
	"fmt"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
)

type User struct {
	ID                uuid.UUID
	Name              string
	ProfilePictureKey *string
	StylePreferences  *StylePreferences
}

type UserResponse struct {
	ID                uuid.UUID `json:"id"`
	Name              string    `json:"name"`
	ProfilePictureURL *string   `json:"profile_picture_url"`
}

// CurrentUserResponse is the caller's own user, with the fields other users must not see.
type CurrentUserResponse struct {
	UserResponse
	StylePreferences *StylePreferences `json:"style_preferences,omitzero" doc:"Missing until the user finishes the onboarding preference steps"`
}

// Styles are the onboarding Style answers, in onboarding's order.
var Styles = []string{"chic_avant_garde", "timeless_sophisticated", "colorful_eclectic", "comfortable_relaxed"}

// StylePreferences are the user's onboarding answers. An empty list means no preference.
type StylePreferences struct {
	Style    []string `json:"style" uniqueItems:"true" nullable:"false"`
	Neckline []string `json:"neckline" uniqueItems:"true" nullable:"false"`
	Bottoms  []string `json:"bottoms" uniqueItems:"true" nullable:"false"`
	Shoes    []string `json:"shoes" uniqueItems:"true" nullable:"false"`
	// IncludeOnePieces lets recommendations offer a dress or jumpsuit in place of a top and a bottom.
	IncludeOnePieces bool `json:"include_one_pieces"`
}

// TransformSchema takes each list's allowed values from Styles and the product type lists, so the API, the labeler and
// the prompts all read one copy.
func (StylePreferences) TransformSchema(_ huma.Registry, schema *huma.Schema) *huma.Schema {
	for name, values := range map[string][]string{"style": Styles, "neckline": NecklineTypes, "bottoms": BottomTypes, "shoes": ShoeTypes} {
		schema.Properties[name].Items.Enum = enumValues(values)
	}
	return schema
}

func (p StylePreferences) Value() (driver.Value, error) {
	encoded, err := json.Marshal(p)
	if err != nil {
		return nil, fmt.Errorf("encode style preferences: %w", err)
	}
	return string(encoded), nil
}

// database/sql handles a NULL column itself and never calls Scan with nil.
func (p *StylePreferences) Scan(src any) error {
	raw, ok := src.([]byte)
	if !ok {
		return fmt.Errorf("scan style preferences: unexpected type %T", src)
	}
	return json.Unmarshal(raw, p)
}
