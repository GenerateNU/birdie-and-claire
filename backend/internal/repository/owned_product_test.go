package repository

import (
	"testing"

	"birdie-and-claire/internal/models"
)

// A category with no rule would add an empty condition, which is invalid SQL, and one left over would never be asked for.
func TestEveryProductCategoryHasARule(t *testing.T) {
	if len(categoryRules) != len(models.ProductCategories) {
		t.Errorf("%d rules for %d categories", len(categoryRules), len(models.ProductCategories))
	}
	for _, category := range models.ProductCategories {
		if categoryRules[category] == "" {
			t.Errorf("no rule for category %q", category)
		}
	}
}
