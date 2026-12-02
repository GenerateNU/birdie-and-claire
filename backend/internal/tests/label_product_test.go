package tests

import (
	"context"
	"errors"
	"slices"
	"testing"

	"birdie-and-claire/internal/llm"
	"birdie-and-claire/internal/llm/llmtest"
	"birdie-and-claire/internal/models"
)

const emptyTagLists = `{"colors":[],"formality":[],"occasions":[],"season":[],"pattern":[],"fabric":[],"fit":[]}`

func labelAnswer(target, neckline, bottom, shoe, secondaryType, tags string) string {
	return `{"product_target":"` + target + `","neckline_type":"` + neckline + `","bottom_type":"` + bottom +
		`","shoe_type":"` + shoe + `","secondary_type":"` + secondaryType + `","tags":` + tags + `}`
}

func TestLabelProductKeepsOnlyListedValues(t *testing.T) {
	tags := `{"colors":["Navy","navy","teal"],"formality":["casual"],"occasions":["date night","date_night"],` +
		`"season":["fall"],"pattern":["solid"],"fabric":["viscose","knit"],"fit":["regular"]}`
	fake := &llmtest.Fake{Text: labelAnswer(" Women ", "modest", "", "", "", tags)}

	got, err := llm.LabelProduct(context.Background(), fake, llm.ProductLabelInput{Slot: models.SlotTop})
	if err != nil {
		t.Fatalf("LabelProduct: %v", err)
	}

	if got.Attributes.ProductTarget != "women" {
		t.Errorf("ProductTarget = %q, want women", got.Attributes.ProductTarget)
	}
	if got.Attributes.NecklineType == nil || *got.Attributes.NecklineType != "modest" {
		t.Errorf("NecklineType = %v, want modest", got.Attributes.NecklineType)
	}
	want := models.ProductTags{
		Colors: []string{"navy"}, Formality: []string{"casual"}, Occasions: []string{"date_night"},
		Season: []string{"fall"}, Pattern: []string{"solid"}, Fabric: []string{"knit"}, Fit: []string{"regular"},
	}
	for name, lists := range map[string][2][]string{
		"colors": {got.Attributes.Tags.Colors, want.Colors}, "formality": {got.Attributes.Tags.Formality, want.Formality},
		"occasions": {got.Attributes.Tags.Occasions, want.Occasions}, "season": {got.Attributes.Tags.Season, want.Season},
		"pattern": {got.Attributes.Tags.Pattern, want.Pattern}, "fabric": {got.Attributes.Tags.Fabric, want.Fabric}, "fit": {got.Attributes.Tags.Fit, want.Fit},
	} {
		if !slices.Equal(lists[0], lists[1]) {
			t.Errorf("%s = %q, want %q", name, lists[0], lists[1])
		}
	}
}

func TestLabelProductSetsOnlyTheSlotsOwnType(t *testing.T) {
	answer := labelAnswer("women", "low", "skirt", "heels", "", emptyTagLists)
	tests := []struct {
		slot                               models.ProductSlot
		wantNeckline, wantBottom, wantShoe bool
	}{
		{slot: models.SlotTop, wantNeckline: true},
		{slot: models.SlotBottom, wantBottom: true},
		{slot: models.SlotShoe, wantShoe: true},
		{slot: models.SlotAccessory},
	}

	for _, tt := range tests {
		t.Run(string(tt.slot), func(t *testing.T) {
			got, err := llm.LabelProduct(context.Background(), &llmtest.Fake{Text: answer}, llm.ProductLabelInput{Slot: tt.slot})
			if err != nil {
				t.Fatalf("LabelProduct: %v", err)
			}
			if (got.Attributes.NecklineType != nil) != tt.wantNeckline || (got.Attributes.BottomType != nil) != tt.wantBottom || (got.Attributes.ShoeType != nil) != tt.wantShoe {
				t.Errorf("types = %v / %v / %v, want only the %s slot's type set", got.Attributes.NecklineType, got.Attributes.BottomType, got.Attributes.ShoeType, tt.slot)
			}
		})
	}
}

func TestLabelProductDropsAnUnlistedType(t *testing.T) {
	fake := &llmtest.Fake{Text: labelAnswer("women", "sweetheart", "", "", "", emptyTagLists)}

	got, err := llm.LabelProduct(context.Background(), fake, llm.ProductLabelInput{Slot: models.SlotTop})
	if err != nil {
		t.Fatalf("LabelProduct: %v", err)
	}
	if got.Attributes.NecklineType != nil {
		t.Errorf("NecklineType = %q, want nil for a value off the list", *got.Attributes.NecklineType)
	}
}

func TestLabelProductKeepsOnlyASecondaryTypeOnTheSlotsList(t *testing.T) {
	tests := []struct {
		slot          models.ProductSlot
		secondaryType string
		// "" when the answer's value must be dropped
		want string
	}{
		{slot: models.SlotTop, secondaryType: " Cardigan ", want: "cardigan"},
		{slot: models.SlotOnePiece, secondaryType: "pinafore", want: "pinafore"},
		{slot: models.SlotAccessory, secondaryType: "hat", want: "hat"},
		{slot: models.SlotTop, secondaryType: "hat"},
		{slot: models.SlotAccessory, secondaryType: "cardigan"},
		{slot: models.SlotBottom, secondaryType: "cardigan"},
		{slot: models.SlotShoe, secondaryType: "hat"},
		{slot: models.SlotTop, secondaryType: "shacket"},
		{slot: models.SlotTop, secondaryType: ""},
	}

	for _, tt := range tests {
		t.Run(string(tt.slot)+"/"+tt.secondaryType, func(t *testing.T) {
			fake := &llmtest.Fake{Text: labelAnswer("women", "", "", "", tt.secondaryType, emptyTagLists)}
			got, err := llm.LabelProduct(context.Background(), fake, llm.ProductLabelInput{Slot: tt.slot})
			if err != nil {
				t.Fatalf("LabelProduct: %v", err)
			}
			if tt.want == "" {
				if got.SecondaryType != nil {
					t.Errorf("SecondaryType = %q, want nil", *got.SecondaryType)
				}
				return
			}
			if got.SecondaryType == nil || *got.SecondaryType != tt.want {
				t.Errorf("SecondaryType = %v, want %s", got.SecondaryType, tt.want)
			}
		})
	}
}

func TestLabelProductRetriesAnAnswerWithoutATarget(t *testing.T) {
	fake := &llmtest.Fake{Text: labelAnswer("everyone", "", "", "", "", emptyTagLists)}

	_, err := llm.LabelProduct(context.Background(), fake, llm.ProductLabelInput{Slot: models.SlotAccessory})
	if !errors.Is(err, llm.ErrInvalidOutput) {
		t.Fatalf("err = %v, want ErrInvalidOutput", err)
	}
	if calls := len(fake.Requests()); calls != 2 {
		t.Errorf("made %d calls, want 2", calls)
	}
}
