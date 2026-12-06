package controllers

import (
	"context"

	"birdie-and-claire/internal/errs"
	"birdie-and-claire/internal/models"
	"birdie-and-claire/internal/services"
	"birdie-and-claire/internal/utils/pagination"

	"github.com/danielgtaylor/huma/v2"
)

type ProductController struct {
	service services.ProductService
}

func NewProductController(service services.ProductService) *ProductController {
	return &ProductController{service: service}
}

type ListUnownedProductsInput struct {
	pagination.CursorParams
}

type ListUnownedProductsOutput struct {
	Body pagination.Page[models.ProductResponse]
}

func (c *ProductController) ListUnownedProducts(ctx context.Context, input *ListUnownedProductsInput) (*ListUnownedProductsOutput, error) {
	page, err := c.service.ListUnownedProducts(ctx, input.CursorParams)
	if err != nil {
		return nil, errs.ToHuma(ctx, err)
	}
	return &ListUnownedProductsOutput{Body: page}, nil
}

type ListBirdieAndClaireProductsInput struct {
	pagination.CursorParams
	Slots []models.ProductSlot `query:"slot,explode" required:"true" nullable:"false" minItems:"1" doc:"Slots to list; repeat the parameter for more than one"`
	models.ProductTypeFilter
	models.SecondaryTypeFilter
	OwnedOnly bool   `query:"owned_only" doc:"Only products the authenticated user owns"`
	Search    string `query:"q" maxLength:"100" doc:"Words to search for, ignoring case. A product matches when every word starts a word in its title, product type, secondary type or Shopify tags, so \"red sweater\" matches a red title and a Sweaters type. Underscores and hyphens split words. A first page with fewer matches than limit is topped up with similar products"`
}

var _ huma.Resolver = (*ListBirdieAndClaireProductsInput)(nil)

func (input *ListBirdieAndClaireProductsInput) Resolve(ctx huma.Context) []error {
	// huma skips embedded resolvers once the outer type has its own, so the cursor is decoded here
	if errs := input.CursorParams.Resolve(ctx); errs != nil {
		return errs
	}
	if err := checkTopSlotOnly(input.SecondaryTypeFilter, input.Slots); err != nil {
		return []error{err}
	}
	return nil
}

// checkTopSlotOnly rejects a secondary type filter unless every slot is top, the only slot whose types it names.
func checkTopSlotOnly(filter models.SecondaryTypeFilter, slots []models.ProductSlot) error {
	if !filter.HasSecondaryTypes() {
		return nil
	}
	for _, slot := range slots {
		if slot != models.SlotTop {
			return &huma.ErrorDetail{Message: "secondary_type and exclude_secondary_type apply to the top slot only", Location: "query"}
		}
	}
	return nil
}

type ListBirdieAndClaireProductsOutput struct {
	Body models.BirdieAndClaireProductPage
}

func (c *ProductController) ListBirdieAndClaireProducts(ctx context.Context, input *ListBirdieAndClaireProductsInput) (*ListBirdieAndClaireProductsOutput, error) {
	filter := models.BirdieAndClaireProductFilter{
		Slots:               input.Slots,
		ProductTypeFilter:   input.ProductTypeFilter,
		SecondaryTypeFilter: input.SecondaryTypeFilter,
		OwnedOnly:           input.OwnedOnly,
		SearchWords:         models.SplitSearchWords(input.Search),
	}
	page, err := c.service.ListBirdieAndClaireProducts(ctx, filter, input.CursorParams)
	if err != nil {
		return nil, errs.ToHuma(ctx, err)
	}
	return &ListBirdieAndClaireProductsOutput{Body: page}, nil
}
