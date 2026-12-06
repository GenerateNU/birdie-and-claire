package models

import (
	"reflect"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
)

type RecommendationRequest struct {
	Occasion string                 `json:"occasion" required:"true" minLength:"1" maxLength:"250" doc:"A preset such as \"Workday\" or the shopper's own words"`
	Details  []RecommendationDetail `json:"details" required:"false" doc:"The shopper's other answers, each key at most once"`
	// 6 is the most pieces that can share an outfit: a jacket, a top, a bottom or a one-piece worn over the top, a shoe
	// and two accessories
	IncludeProductIDs []uuid.UUID `json:"include_product_ids" required:"false" nullable:"false" maxItems:"6" doc:"Active Birdie & Claire products the shopper picked, each worn in every outfit. At most one jacket, top, bottom, one-piece and shoe, and two accessories. A one-piece can't come with a bottom, and a one-piece with no secondary type can't come with a top that has none. Anything else is a 400"`
}

type RecommendationDetail struct {
	Key RecommendationDetailKey `json:"key" enum:"weather,setting,conditions,vibe,custom"`
	// 250 is the custom limit; weather, setting, conditions, and vibe values are checked against their lists
	Value string `json:"value" minLength:"1" maxLength:"250" doc:"For weather, one of RecommendationWeather; for setting, one of RecommendationSetting; for conditions, distinct RecommendationCondition values separated by commas, such as \"humid,rainy\"; for vibe, one of RecommendationVibe; free text for custom. The server checks the value against its key"`
}

// TransformSchema points value at the RecommendationWeather, RecommendationSetting, RecommendationCondition, and RecommendationVibe schemas from
// RegisterRecommendationEnums. The free-text branch keeps validation as it was: the controller
// checks a value against its key's list.
func (RecommendationDetail) TransformSchema(_ huma.Registry, s *huma.Schema) *huma.Schema {
	s.Properties["value"].AnyOf = []*huma.Schema{
		{Ref: "#/components/schemas/RecommendationWeather"},
		{Ref: "#/components/schemas/RecommendationSetting"},
		{Ref: "#/components/schemas/RecommendationCondition"},
		{Ref: "#/components/schemas/RecommendationVibe"},
		{Type: huma.TypeString},
	}

	return s
}

// RegisterRecommendationEnums adds the weather, setting, condition, and vibe lists to the spec as named schemas, so the
// frontend can generate its buttons from them.
func RegisterRecommendationEnums(r huma.Registry) {
	schemas := r.Map()
	schemas["RecommendationWeather"] = &huma.Schema{Type: huma.TypeString, Enum: enumValues(RecommendationWeathers)}
	schemas["RecommendationSetting"] = &huma.Schema{Type: huma.TypeString, Enum: enumValues(RecommendationSettings)}
	schemas["RecommendationCondition"] = &huma.Schema{Type: huma.TypeString, Enum: enumValues(RecommendationConditions)}
	schemas["RecommendationVibe"] = &huma.Schema{Type: huma.TypeString, Enum: enumValues(RecommendationVibes)}
}

func enumValues[T ~string](values []T) []any {
	enum := make([]any, len(values))
	for i, value := range values {
		// Huma compares a request's parsed string to each value with ==, which a named string type never equals.
		enum[i] = string(value)
	}
	return enum
}

// RecommendationDetailKey names one question in the occasion flow; a new question is a new key.
type RecommendationDetailKey string

const (
	DetailWeather    RecommendationDetailKey = "weather"
	DetailSetting    RecommendationDetailKey = "setting"
	DetailConditions RecommendationDetailKey = "conditions"
	DetailVibe       RecommendationDetailKey = "vibe"
	DetailCustom     RecommendationDetailKey = "custom"
)

// RecommendationWeathers, RecommendationSettings, RecommendationConditions, and RecommendationVibes are
// the values the occasion flow's buttons send. The spec publishes them as the RecommendationWeather,
// RecommendationSetting, RecommendationCondition, and RecommendationVibe schemas, which the frontend
// client is generated from.
var (
	RecommendationWeathers   = []string{"hot", "warm", "chilly", "cold", "rainy", "windy", "snowy", "storm"}
	RecommendationSettings   = []string{"outdoors", "indoors"}
	RecommendationConditions = []string{"humid", "rainy", "snowy", "stormy", "windy"}
	RecommendationVibes      = []string{"professional", "chic", "casual", "sophisticated", "colorful"}
)

// OccasionPromptLabel and DetailPromptLabels name each answer in the prompt.
const OccasionPromptLabel = "occasion"

var DetailPromptLabels = map[RecommendationDetailKey]string{
	DetailWeather:    "weather",
	DetailSetting:    "setting",
	DetailConditions: "conditions",
	DetailVibe:       "vibe",
	DetailCustom:     "custom",
}

type RecommendationResponse struct {
	ExpandedAnswers RecommendationExpandedAnswers `json:"expanded_answers"`
	Outfits         []RecommendedOutfit           `json:"outfits" nullable:"false" doc:"Up to 3 outfits, best first; fewer only when every searched slot has fewer matching products. Included products leave their slots unsearched, so when they fill every slot there is exactly one outfit"`
}

// OutfitKind says which shape a RecommendedOutfit has.
type OutfitKind string

const (
	OutfitSeparates OutfitKind = "separates"
	OutfitOnePiece  OutfitKind = "one_piece"
)

// RecommendedOutfit takes the same rank from each slot's search, so outfit n holds every slot's nth match, and every
// included product. Kind says whether it holds a top and bottom or a one-piece. A one-piece outfit has a top only when
// the shopper included one to wear under it. A slot that found fewer than n products is left out, so one empty slot
// never holds back the others. The spec describes it as SeparatesOutfit or OnePieceOutfit.
type RecommendedOutfit struct {
	Kind        OutfitKind        `json:"kind"`
	Jacket      *ProductResponse  `json:"jacket,omitzero"`
	Top         *ProductResponse  `json:"top,omitzero"`
	Bottom      *ProductResponse  `json:"bottom,omitzero"`
	OnePiece    *ProductResponse  `json:"one_piece,omitzero"`
	Accessories []ProductResponse `json:"accessories"`
	Shoe        *ProductResponse  `json:"shoe,omitzero"`
}

// SeparatesOutfit and OnePieceOutfit exist only to describe RecommendedOutfit's two shapes in the spec.
type SeparatesOutfit struct {
	Kind        OutfitKind        `json:"kind" enum:"separates"`
	Jacket      *ProductResponse  `json:"jacket,omitzero" doc:"Only an included jacket; the recommender never searches for one"`
	Top         *ProductResponse  `json:"top,omitzero" doc:"Missing when no top matched"`
	Bottom      *ProductResponse  `json:"bottom,omitzero" doc:"Missing when no bottom matched"`
	Accessories []ProductResponse `json:"accessories" nullable:"false" doc:"The included accessories, or else the matched one; empty when none matched"`
	Shoe        *ProductResponse  `json:"shoe,omitzero" doc:"Missing when no shoe matched"`
}

type OnePieceOutfit struct {
	Kind        OutfitKind        `json:"kind" enum:"one_piece"`
	Jacket      *ProductResponse  `json:"jacket,omitzero" doc:"Only an included jacket; the recommender never searches for one"`
	Top         *ProductResponse  `json:"top,omitzero" doc:"Only an included top worn under the one-piece; the recommender never searches for one"`
	OnePiece    *ProductResponse  `json:"one_piece" doc:"A dress or jumpsuit in place of the top and bottom"`
	Accessories []ProductResponse `json:"accessories" nullable:"false" doc:"The included accessories, or else the matched one; empty when none matched"`
	Shoe        *ProductResponse  `json:"shoe,omitzero" doc:"Missing when no shoe matched"`
}

// Schema makes kind a discriminator, so a generated client can narrow an outfit to one shape.
func (RecommendedOutfit) Schema(r huma.Registry) *huma.Schema {
	separates := r.Schema(reflect.TypeFor[SeparatesOutfit](), true, "")
	onePiece := r.Schema(reflect.TypeFor[OnePieceOutfit](), true, "")
	return &huma.Schema{
		OneOf: []*huma.Schema{separates, onePiece},
		Discriminator: &huma.Discriminator{
			PropertyName: "kind",
			Mapping:      map[string]string{string(OutfitSeparates): separates.Ref, string(OutfitOnePiece): onePiece.Ref},
		},
	}
}

type RecommendationExpandedAnswers struct {
	Slots       RecommendationExpandedSlots `json:"slots" doc:"The search phrase used for each slot"`
	ExcludeTags []string                    `json:"exclude_tags" nullable:"false" doc:"Products carrying any of these tags were left out"`
	NiceTags    []string                    `json:"nice_tags" nullable:"false" doc:"Each matching tag moved a product up the ranking"`
}

type RecommendationExpandedSlots struct {
	Top       string `json:"top"`
	Bottom    string `json:"bottom"`
	OnePiece  string `json:"one_piece" doc:"Searched only when the shopper includes one-pieces"`
	Accessory string `json:"accessory"`
	Shoe      string `json:"shoe"`
}
