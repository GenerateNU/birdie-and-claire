package services

import (
	"encoding/json"
	"os"
	"testing"

	"birdie-and-claire/internal/models"
)

func TestFormatStylePreferences(t *testing.T) {
	tests := []struct {
		name        string
		preferences *models.StylePreferences
		want        string
	}{
		{name: "NULL or no users row", preferences: nil, want: ""},
		{name: "empty lists", preferences: &models.StylePreferences{Style: []string{}, Neckline: []string{}, Bottoms: []string{}, Shoes: []string{}}, want: ""},
		{name: "bottoms and shoes", preferences: &models.StylePreferences{Bottoms: []string{"skirt"}, Shoes: []string{"flats"}}, want: "bottoms: skirt; shoes: flats"},
		{name: "saved out of order", preferences: &models.StylePreferences{Bottoms: []string{"shorts", "pants"}, Shoes: []string{"flats", "sneakers"}},
			want: "bottoms: pants, shorts; shoes: sneakers, flats"},
		{name: "style after bottoms and shoes", preferences: &models.StylePreferences{Style: []string{"comfortable_relaxed", "chic_avant_garde"}, Shoes: []string{"flats"}},
			want: "shoes: flats; style: chic_avant_garde, comfortable_relaxed"},
		{name: "neckline is not sent", preferences: &models.StylePreferences{Neckline: []string{"low"}}, want: ""},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := formatStylePreferences(tt.preferences); got != tt.want {
				t.Errorf("formatStylePreferences = %q, want %q", got, tt.want)
			}
		})
	}
}

// the fixture stores each pair's style preferences but not the text they become, so the text is written out here
func TestFormatStylePreferencesForEveryEvalPair(t *testing.T) {
	wantByPair := map[int]string{
		1:  "shoes: heels",
		2:  "shoes: sneakers",
		3:  "shoes: sandals",
		4:  "bottoms: skirt",
		5:  "bottoms: pants",
		6:  "bottoms: skirt",
		7:  "shoes: sandals",
		8:  "shoes: flats",
		9:  "shoes: heels, flats",
		10: "shoes: boots",
		11: "",
		12: "",
		13: "shoes: sneakers, boots, sandals, heels, flats",
		14: "bottoms: pants, skirt, shorts",
		15: "style: colorful_eclectic",
		16: "style: comfortable_relaxed",
		17: "style: colorful_eclectic",
		18: "style: timeless_sophisticated",
		19: "shoes: heels",
		20: "bottoms: skirt; shoes: flats; style: chic_avant_garde",
	}

	raw, err := os.ReadFile("../tests/testdata/style_preferences_eval.json")
	if err != nil {
		t.Fatalf("read eval fixture: %v", err)
	}
	var fixture struct {
		Pairs []struct {
			Number           int                     `json:"number"`
			StylePreferences models.StylePreferences `json:"style_preferences"`
		} `json:"pairs"`
	}
	if err := json.Unmarshal(raw, &fixture); err != nil {
		t.Fatalf("decode eval fixture: %v", err)
	}
	if len(fixture.Pairs) != len(wantByPair) {
		t.Fatalf("fixture has %d pairs, want %d", len(fixture.Pairs), len(wantByPair))
	}

	for _, pair := range fixture.Pairs {
		want, ok := wantByPair[pair.Number]
		if !ok {
			t.Errorf("pair %d has no expected text", pair.Number)
			continue
		}
		if got := formatStylePreferences(&pair.StylePreferences); got != want {
			t.Errorf("pair %d: formatStylePreferences = %q, want %q", pair.Number, got, want)
		}
	}
}
