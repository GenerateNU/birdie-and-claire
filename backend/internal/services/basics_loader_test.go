package services

import (
	"os"
	"strings"
	"testing"
)

func TestBasicsFileIsValid(t *testing.T) {
	data, err := os.ReadFile("../../data/basics.json")
	if err != nil {
		t.Fatalf("read basics file: %v", err)
	}
	if _, err := ParseBasics(data); err != nil {
		t.Fatalf("ParseBasics: %v", err)
	}
}

func TestParseBasicsRejectsValuesOffTheirLists(t *testing.T) {
	const validTags = `{"colors": ["black"], "formality": ["casual"], "occasions": ["everyday"], "season": ["summer"], "pattern": ["solid"], "fabric": ["denim"], "fit": ["regular"]}`
	entry := func(extra, tags string) string {
		return `[{"id": "22e8e7f2-752b-4744-98c1-4b314b660e79", "name": "Black Jeans", "product_type": "Jeans", "slot": "bottom",
			"source": "basic", "image_file": "black-jeans.png", "source_url": "generated:openai", "product_target": "women", ` + extra + `"tags": ` + tags + `}]`
	}
	topEntry := func(extra string) string {
		return `[{"id": "6f2a0c55-6d41-4f2e-9a52-2e8a4c3d9b10", "name": "Black Blazer", "product_type": "Blazers", "slot": "top",
			"source": "basic", "image_file": "black-blazer.png", "source_url": "generated:openai", "product_target": "women", ` + extra + `"tags": ` + validTags + `}]`
	}

	tests := []struct {
		name string
		data string
		want string
	}{
		{name: "valid", data: entry(`"bottom_type": "pants", `, validTags)},
		{name: "unlisted color", data: entry("", strings.Replace(validTags, `"black"`, `"tan"`, 1)), want: `colors value "tan"`},
		{name: "type for another slot", data: entry(`"shoe_type": "boots", `, validTags), want: "shoe_type is set on a bottom"},
		{name: "unlisted type", data: entry(`"bottom_type": "culottes", `, validTags), want: `bottom_type "culottes"`},
		{name: "missing tag list", data: entry("", strings.Replace(validTags, `"fit": ["regular"]`, `"fit": null`, 1)), want: "fit is missing"},
		{name: "unknown field", data: entry(`"colour": "black", `, validTags), want: "unknown field"},
		{name: "top secondary type", data: topEntry(`"secondary_type": "blazer", `)},
		{name: "plain top", data: topEntry(`"secondary_type": "", `)},
		{name: "unlabeled top", data: topEntry("")},
		{name: "unlisted secondary type", data: topEntry(`"secondary_type": "hoodie", `), want: `secondary_type "hoodie" is not on its list`},
		{name: "another slot's secondary type", data: topEntry(`"secondary_type": "hat", `), want: `secondary_type "hat" is not on its list`},
		{name: "secondary type on a slot with none", data: entry(`"secondary_type": "jacket", `, validTags), want: "secondary_type is set on a bottom"},
		{name: "no secondary type on a bottom", data: entry(`"secondary_type": "", `, validTags)},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			_, err := ParseBasics([]byte(test.data))
			if test.want == "" {
				if err != nil {
					t.Fatalf("ParseBasics: %v", err)
				}
				return
			}
			if err == nil || !strings.Contains(err.Error(), test.want) {
				t.Fatalf("ParseBasics error = %v, want it to contain %q", err, test.want)
			}
		})
	}
}
