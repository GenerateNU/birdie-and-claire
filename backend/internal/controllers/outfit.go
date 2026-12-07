package controllers

import (
	"context"
	"strings"

	"birdie-and-claire/internal/errs"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/services"
	"birdie-and-claire/internal/utils/pagination"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
)

type OutfitController struct {
	service services.OutfitService
}

func NewOutfitController(service services.OutfitService) *OutfitController {
	return &OutfitController{service: service}
}

type CreateOutfitInput struct {
	Body struct {
		Name        string      `json:"name" required:"true" minLength:"1" maxLength:"100" doc:"Display name for the outfit"`
		Description string      `json:"description,omitempty" maxLength:"500" doc:"Free-text description of the outfit"`
		Tags        []string    `json:"tags,omitempty" nullable:"false" maxItems:"10" minLength:"1" maxLength:"30" doc:"Free-text labels such as weather or occasion; each is 1 to 30 characters and unique ignoring case"`
		ProductIDs  []uuid.UUID `json:"product_ids" required:"true" nullable:"false" minItems:"1" doc:"IDs of the products in the outfit"`
	}
}

var _ huma.Resolver = (*CreateOutfitInput)(nil)

// checkDuplicateProductIDs compares parsed UUIDs, so differently cased spellings of one ID still count as duplicates.
func checkDuplicateProductIDs(ids []uuid.UUID) error {
	seen := make(map[uuid.UUID]bool, len(ids))
	for _, id := range ids {
		if seen[id] {
			return huma.Error400BadRequest("duplicate product id")
		}
		seen[id] = true
	}
	return nil
}

// cleanTags trims each tag in place, since the length limits in the struct tags run before this and
// a tag of spaces would pass them. A tag left empty or repeating another ignoring case is rejected.
func cleanTags(tags []string) error {
	seen := make(map[string]bool, len(tags))
	for i, tag := range tags {
		tag = strings.TrimSpace(tag)
		if tag == "" {
			return huma.Error400BadRequest("tag must not be blank")
		}
		key := strings.ToLower(tag)
		if seen[key] {
			return huma.Error400BadRequest("duplicate tag")
		}
		seen[key] = true
		tags[i] = tag
	}
	return nil
}

func (input *CreateOutfitInput) Resolve(huma.Context) []error {
	if err := checkDuplicateProductIDs(input.Body.ProductIDs); err != nil {
		return []error{err}
	}
	if err := cleanTags(input.Body.Tags); err != nil {
		return []error{err}
	}
	return nil
}

// Create saves an outfit for the authenticated user and returns it with its products and their cart links.
func (c *OutfitController) Create(ctx context.Context, input *CreateOutfitInput) (*OutfitDetailOutput, error) {
	outfit, err := c.service.Create(ctx, models.CreateOutfitParams{
		Name:        input.Body.Name,
		Description: input.Body.Description,
		Tags:        input.Body.Tags,
		ProductIDs:  input.Body.ProductIDs,
	})
	if err != nil {
		return nil, errs.ToHuma(ctx, err)
	}
	return &OutfitDetailOutput{Body: outfit}, nil
}

type OutfitIDInput struct {
	ID uuid.UUID `path:"id" doc:"Outfit ID"`
}

// Get returns one of the authenticated user's outfits with its products and their cart links.
func (c *OutfitController) Get(ctx context.Context, input *OutfitIDInput) (*OutfitDetailOutput, error) {
	outfit, err := c.service.Get(ctx, input.ID)
	if err != nil {
		return nil, errs.ToHuma(ctx, err)
	}
	return &OutfitDetailOutput{Body: outfit}, nil
}

type OutfitDetailOutput struct {
	Body models.OutfitDetailResponse
}

type UpdateOutfitInput struct {
	OutfitIDInput
	// An empty name or product list is not a meaningful update, so a zero value means not provided.
	// An empty description or tags is meaningful: it clears them, and only an absent or null field leaves them alone.
	Body struct {
		Name        string      `json:"name,omitempty" minLength:"1" maxLength:"100" doc:"New display name for the outfit"`
		Description *string     `json:"description,omitempty" maxLength:"500" doc:"New description; an empty string clears it"`
		Tags        []string    `json:"tags,omitempty" nullable:"true" maxItems:"10" minLength:"1" maxLength:"30" doc:"Every tag on the outfit; replaces the current set, and an empty list clears it. Each is 1 to 30 characters and unique ignoring case"`
		ProductIDs  []uuid.UUID `json:"product_ids,omitempty" nullable:"true" minItems:"1" doc:"IDs of every product in the outfit; replaces the current set"`
	}
}

var _ huma.Resolver = (*UpdateOutfitInput)(nil)

func (input *UpdateOutfitInput) Resolve(huma.Context) []error {
	body := input.Body
	if body.Name == "" && len(body.ProductIDs) == 0 && body.Description == nil && body.Tags == nil {
		return []error{&huma.ErrorDetail{Location: "body", Message: "body must set name, description, tags, or product_ids"}}
	}
	if err := checkDuplicateProductIDs(body.ProductIDs); err != nil {
		return []error{err}
	}
	if err := cleanTags(body.Tags); err != nil {
		return []error{err}
	}
	return nil
}

func (c *OutfitController) Update(ctx context.Context, input *UpdateOutfitInput) (*OutfitDetailOutput, error) {
	outfit, err := c.service.Update(ctx, input.ID, models.UpdateOutfitParams{
		Name:        input.Body.Name,
		Description: input.Body.Description,
		Tags:        input.Body.Tags,
		ProductIDs:  input.Body.ProductIDs,
	})
	if err != nil {
		return nil, errs.ToHuma(ctx, err)
	}
	return &OutfitDetailOutput{Body: outfit}, nil
}

type ShareOutfitOutput struct {
	Body models.ShareOutfitResponse
}

// Share makes one of the authenticated user's outfits public and returns its link.
func (c *OutfitController) Share(ctx context.Context, input *OutfitIDInput) (*ShareOutfitOutput, error) {
	share, err := c.service.Share(ctx, input.ID)
	if err != nil {
		return nil, errs.ToHuma(ctx, err)
	}
	return &ShareOutfitOutput{Body: share}, nil
}

// Unshare makes one of the authenticated user's outfits private again.
func (c *OutfitController) Unshare(ctx context.Context, input *OutfitIDInput) (*struct{}, error) {
	if err := c.service.Unshare(ctx, input.ID); err != nil {
		return nil, errs.ToHuma(ctx, err)
	}
	return nil, nil
}

// Delete removes one of the authenticated user's outfits.
func (c *OutfitController) Delete(ctx context.Context, input *OutfitIDInput) (*struct{}, error) {
	if err := c.service.Delete(ctx, input.ID); err != nil {
		return nil, errs.ToHuma(ctx, err)
	}
	return nil, nil
}

type SharedOutfitOutput struct {
	Body models.SharedOutfitResponse
}

// GetShared returns a shared outfit to anyone, signed in or not.
func (c *OutfitController) GetShared(ctx context.Context, input *OutfitIDInput) (*SharedOutfitOutput, error) {
	outfit, err := c.service.GetShared(ctx, input.ID)
	if err != nil {
		return nil, errs.ToHuma(ctx, err)
	}
	return &SharedOutfitOutput{Body: outfit}, nil
}

type ListOutfitsInput struct {
	pagination.CursorParams
	CollectionIDs []uuid.UUID `query:"collection_id,explode" nullable:"false" maxItems:"100" uniqueItems:"true" doc:"Only outfits in at least one of these collections; an outfit in several of them appears once. Repeat the parameter for more than one, without repeating an ID. A collection that doesn't exist or isn't the user's matches nothing. Every outfit when left out."`
}

type ListOutfitsOutput struct {
	Body models.ListOutfitsResponse
}

// List returns a page of the authenticated user's outfits, newest first.
func (c *OutfitController) List(ctx context.Context, input *ListOutfitsInput) (*ListOutfitsOutput, error) {
	page, err := c.service.List(ctx, input.CollectionIDs, input.CursorParams)
	if err != nil {
		return nil, errs.ToHuma(ctx, err)
	}
	return &ListOutfitsOutput{Body: page}, nil
}

type SuggestOutfitItemsInput struct {
	OutfitIDInput
	ProductIDs []uuid.UUID        `query:"product_id,explode" maxItems:"10" doc:"Catalog products to find similar products for; repeat the parameter, up to 10 times. Set exactly one of product_id and slot"`
	Slot       models.ProductSlot `query:"slot" doc:"A slot to suggest products for, ranked against every product in the saved outfit. Set exactly one of product_id and slot. secondary_type and exclude_secondary_type apply only with slot, and only when slot is top; sending either with product_id or another slot returns 422"`
	models.SecondaryTypeFilter
	Limit int `query:"limit" default:"12" minimum:"1" maximum:"30" doc:"Most products to return for each product, or for the slot"`
}

var _ huma.Resolver = (*SuggestOutfitItemsInput)(nil)

func (input *SuggestOutfitItemsInput) Resolve(huma.Context) []error {
	hasProductIDs := len(input.ProductIDs) > 0
	hasSlot := input.Slot != ""
	if hasProductIDs && hasSlot || !hasProductIDs && !hasSlot {
		return []error{&huma.ErrorDetail{Message: "set exactly one of product_id and slot", Location: "query"}}
	}
	// a swap keeps the anchor's own secondary type, so a type filter there would contradict it
	if hasProductIDs && input.HasSecondaryTypes() {
		return []error{&huma.ErrorDetail{Message: "secondary_type and exclude_secondary_type need slot", Location: "query"}}
	}
	if hasSlot {
		if err := checkTopSlotOnly(input.SecondaryTypeFilter, []models.ProductSlot{input.Slot}); err != nil {
			return []error{err}
		}
	}
	if err := checkDuplicateProductIDs(input.ProductIDs); err != nil {
		return []error{err}
	}
	return nil
}

type SuggestOutfitItemsOutput struct {
	Body models.OutfitSuggestionsResponse
}

// SuggestItems returns, closest first, products like each requested product, or the requested slot's products that go
// with the saved outfit.
func (c *OutfitController) SuggestItems(ctx context.Context, input *SuggestOutfitItemsInput) (*SuggestOutfitItemsOutput, error) {
	response := models.OutfitSuggestionsResponse{
		Suggestions:     map[uuid.UUID][]models.ProductResponse{},
		SlotSuggestions: []models.ProductResponse{},
	}
	var err error
	if input.Slot != "" {
		params := models.SuggestForSlotParams{Slot: input.Slot, SecondaryTypeFilter: input.SecondaryTypeFilter, Limit: input.Limit}
		response.SlotSuggestions, err = c.service.SuggestForSlot(ctx, input.ID, params)
	} else {
		response.Suggestions, err = c.service.Suggest(ctx, input.ID, input.ProductIDs, input.Limit)
	}
	if err != nil {
		return nil, errs.ToHuma(ctx, err)
	}
	return &SuggestOutfitItemsOutput{Body: response}, nil
}
