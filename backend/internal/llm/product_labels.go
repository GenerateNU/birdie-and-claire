package llm

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"

	"birdie-and-claire/internal/models"
)

const labelProductAttempts = 2

// ProductLabelInput is a store product as the labeling prompt sees it. The text comes from Shopify, and LabelProduct
// treats it as untrusted.
type ProductLabelInput struct {
	Slot        models.ProductSlot `json:"slot"`
	Title       string             `json:"title"`
	Description string             `json:"description"`
	Tags        []string           `json:"tags"`
	// "name: value" lines from the store's options and metafields, such as "fabric: 72% EcoViscose; 28% PBT"
	StoreDetails []string `json:"store_details"`
	ImageURLs    []string `json:"image_urls"`
}

type labelProductInput struct {
	Product    labeledProduct  `json:"product"`
	Slot       string          `json:"slot"`
	Vocabulary labelVocabulary `json:"vocabulary"`
	ImageURLs  []string        `json:"image_urls"`
}

type labeledProduct struct {
	Title        string   `json:"title"`
	Description  string   `json:"description"`
	Tags         []string `json:"tags"`
	StoreDetails []string `json:"store_details"`
}

// productLabels is the model's answer. The schema leaves the lists open so one stray value is dropped instead of
// failing the whole answer, and an empty type means the product is not in that type's slot.
type productLabels struct {
	ProductTarget string             `json:"product_target"`
	NecklineType  string             `json:"neckline_type"`
	BottomType    string             `json:"bottom_type"`
	ShoeType      string             `json:"shoe_type"`
	SecondaryType string             `json:"secondary_type"`
	Tags          models.ProductTags `json:"tags"`
}

type labelVocabulary struct {
	ProductTarget []string           `json:"product_target"`
	NecklineType  []string           `json:"neckline_type"`
	BottomType    []string           `json:"bottom_type"`
	ShoeType      []string           `json:"shoe_type"`
	SecondaryType []string           `json:"secondary_type"`
	Tags          models.ProductTags `json:"tags"`
}

// ProductLabelOutput is what LabelProduct read off a product. SecondaryType is kept out of Attributes because it is
// stored in its own column, which the catalog can be filtered on.
type ProductLabelOutput struct {
	Attributes    models.ProductAttributes
	SecondaryType *string
}

// LabelProduct reads a product's photos and store data into attributes and a secondary type. Every fixed-list value in
// a nil-error result is on its list, and only the types for input.Slot can be set.
func LabelProduct(ctx context.Context, client Client, input ProductLabelInput) (ProductLabelOutput, error) {
	// never nil, so a slot with no secondary types shows the model [] and not null
	secondaryTypes := append([]string{}, models.SecondaryTypesForSlot(input.Slot)...)
	req := Request{
		promptName: "label_product",
		promptInput: labelProductInput{
			Product: labeledProduct{
				Title:        stripDotpromptMarkers(input.Title),
				Description:  stripDotpromptMarkers(input.Description),
				Tags:         stripEachDotpromptMarkers(input.Tags),
				StoreDetails: stripEachDotpromptMarkers(input.StoreDetails),
			},
			Slot: string(input.Slot),
			Vocabulary: labelVocabulary{
				ProductTarget: models.ProductTargets,
				NecklineType:  models.NecklineTypes,
				BottomType:    models.BottomTypes,
				ShoeType:      models.ShoeTypes,
				SecondaryType: secondaryTypes,
				Tags:          models.ProductTagValues,
			},
			ImageURLs: stripEachDotpromptMarkers(input.ImageURLs),
		},
	}
	var err error
	for range labelProductAttempts {
		var labels productLabels
		labels, err = Generate[productLabels](ctx, client, req)
		var output ProductLabelOutput
		if err == nil {
			output, err = toProductLabelOutput(labels, input.Slot)
		}
		// the client already retries transport errors, 429 and 5xx, so only a bad answer is retried here
		if !errors.Is(err, ErrInvalidOutput) {
			return output, err
		}
	}
	return ProductLabelOutput{}, err
}

// toProductLabelOutput drops every value outside its list, and a secondary type outside the slot's own list. A product
// target is the one value every product needs, so a missing one fails the answer.
func toProductLabelOutput(labels productLabels, slot models.ProductSlot) (ProductLabelOutput, error) {
	target := normalizeLabel(labels.ProductTarget)
	if !slices.Contains(models.ProductTargets, target) {
		return ProductLabelOutput{}, fmt.Errorf("%w: product target is not on its list", ErrInvalidOutput)
	}

	attributes := models.ProductAttributes{
		ProductTarget: target,
		Tags: models.ProductTags{
			Colors:    keepListed(labels.Tags.Colors, models.ProductTagValues.Colors),
			Formality: keepListed(labels.Tags.Formality, models.ProductTagValues.Formality),
			Occasions: keepListed(labels.Tags.Occasions, models.ProductTagValues.Occasions),
			Season:    keepListed(labels.Tags.Season, models.ProductTagValues.Season),
			Pattern:   keepListed(labels.Tags.Pattern, models.ProductTagValues.Pattern),
			Fabric:    keepListed(labels.Tags.Fabric, models.ProductTagValues.Fabric),
			Fit:       keepListed(labels.Tags.Fit, models.ProductTagValues.Fit),
		},
	}
	switch slot {
	case models.SlotTop:
		attributes.NecklineType = listedOrNil(labels.NecklineType, models.NecklineTypes)
	case models.SlotBottom:
		attributes.BottomType = listedOrNil(labels.BottomType, models.BottomTypes)
	case models.SlotShoe:
		attributes.ShoeType = listedOrNil(labels.ShoeType, models.ShoeTypes)
	}
	return ProductLabelOutput{
		Attributes:    attributes,
		SecondaryType: listedOrNil(labels.SecondaryType, models.SecondaryTypesForSlot(slot)),
	}, nil
}

func normalizeLabel(value string) string {
	return strings.ToLower(strings.TrimSpace(value))
}

// keepListed never returns nil, so an empty list is stored as [] and not null
func keepListed(values, allowed []string) []string {
	kept := make([]string, 0, len(values))
	for _, value := range values {
		value = normalizeLabel(value)
		if slices.Contains(allowed, value) && !slices.Contains(kept, value) {
			kept = append(kept, value)
		}
	}
	return kept
}

func listedOrNil(value string, allowed []string) *string {
	value = normalizeLabel(value)
	if !slices.Contains(allowed, value) {
		return nil
	}
	return &value
}

// LabelInputHash changes when the product's label input or the labeling prompt changes, so editing the prompt
// relabels the catalog on the next sync.
func LabelInputHash(input ProductLabelInput) (string, error) {
	prompt, err := promptFS.ReadFile("prompts/label_product.prompt")
	if err != nil {
		return "", fmt.Errorf("read label prompt: %w", err)
	}
	encodedInput, err := json.Marshal(input)
	if err != nil {
		return "", fmt.Errorf("encode label input: %w", err)
	}
	sum := sha256.Sum256(append(prompt, encodedInput...))
	return hex.EncodeToString(sum[:]), nil
}

func stripEachDotpromptMarkers(values []string) []string {
	stripped := make([]string, len(values))
	for i, value := range values {
		stripped[i] = stripDotpromptMarkers(value)
	}
	return stripped
}
