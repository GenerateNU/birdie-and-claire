package llm

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"unicode/utf8"

	"birdie-and-claire/internal/models"
)

const (
	dotpromptMarker = "<<<dotprompt:"
	// the default free model sometimes answers {}, and in replays it never did so twice for the same answers
	expandAnswersAttempts = 2
	stylePreferencesLabel = "saved preferences"
	// the prompt states both limits, so a longer answer means the model ignored them
	maxTagsPerList  = 10
	maxPhraseLength = 100
)

type expandAnswersInput struct {
	Answers string `json:"answers"`
	// the template can't see inside the encoded answers, so this tells it whether to explain the saved preferences key
	HasStylePreferences bool               `json:"has_style_preferences"`
	StyleValues         []string           `json:"style_values"`
	TagVocabulary       models.ProductTags `json:"tag_vocabulary"`
	TypeVocabulary      typeVocabulary     `json:"type_vocabulary"`
}

// typeVocabulary lists the labeled type values the shopper can rule out, keyed like the product attributes.
type typeVocabulary struct {
	ShoeType     []string `json:"shoe_type"`
	BottomType   []string `json:"bottom_type"`
	NecklineType []string `json:"neckline_type"`
}

// ExpandAnswers takes answers keyed by their prompt label, and stylePreferences as one line built from fixed option
// values, empty when the shopper has none. A nil-error result has trimmed phrases of at most maxPhraseLength characters,
// every one non-blank except one_piece when includeOnePieces is false, and non-nil lowercase tag lists of at most
// maxTagsPerList each.
func ExpandAnswers(ctx context.Context, client Client, answers map[string]string, stylePreferences string, includeOnePieces bool) (ExpandedAnswers, error) {
	stripped := make(map[string]string, len(answers)+1)
	for label, answer := range answers {
		stripped[label] = stripDotpromptMarkers(answer)
	}
	// not stripped, since it holds only fixed option values and no shopper text
	if stylePreferences != "" {
		stripped[stylePreferencesLabel] = stylePreferences
	}
	// json.Marshal escapes quotes and angle brackets, so shopper text cannot close the object or the block around it
	encoded, err := json.Marshal(stripped)
	if err != nil {
		return ExpandedAnswers{}, fmt.Errorf("encode shopper answers: %w", err)
	}

	req := Request{
		promptName: "expand_answers",
		promptInput: expandAnswersInput{
			Answers:             string(encoded),
			HasStylePreferences: stylePreferences != "",
			StyleValues:         models.Styles,
			TagVocabulary:       models.ProductTagValues,
			TypeVocabulary: typeVocabulary{
				ShoeType:     models.ShoeTypes,
				BottomType:   models.BottomTypes,
				NecklineType: models.NecklineTypes,
			},
		},
	}
	for range expandAnswersAttempts {
		var expandedAnswers ExpandedAnswers
		expandedAnswers, err = Generate[ExpandedAnswers](ctx, client, req)
		if err == nil {
			expandedAnswers, err = normalizeExpandedAnswers(expandedAnswers, includeOnePieces)
		}
		// the client already retries transport errors, 429 and 5xx, so only a bad answer is retried here
		if !errors.Is(err, ErrInvalidOutput) {
			return expandedAnswers, err
		}
	}
	return ExpandedAnswers{}, err
}

// normalizeExpandedAnswers trims the phrases and lowercases the tags, then checks them against what the prompt asked
// for. The errors give sizes only, since the phrases and tags are the model's reading of shopper text.
func normalizeExpandedAnswers(answers ExpandedAnswers, includeOnePieces bool) (ExpandedAnswers, error) {
	slots := ExpandedSlots{
		Top:       strings.TrimSpace(answers.Slots.Top),
		Bottom:    strings.TrimSpace(answers.Slots.Bottom),
		OnePiece:  strings.TrimSpace(answers.Slots.OnePiece),
		Accessory: strings.TrimSpace(answers.Slots.Accessory),
		Shoe:      strings.TrimSpace(answers.Slots.Shoe),
	}
	normalized := ExpandedAnswers{
		Slots:       slots,
		ExcludeTags: lowercaseTags(answers.ExcludeTags),
		NiceTags:    lowercaseTags(answers.NiceTags),
	}

	if len(normalized.ExcludeTags) > maxTagsPerList || len(normalized.NiceTags) > maxTagsPerList {
		return ExpandedAnswers{}, fmt.Errorf("%w: %d exclude and %d nice tags, more than %d per list",
			ErrInvalidOutput, len(normalized.ExcludeTags), len(normalized.NiceTags), maxTagsPerList)
	}

	type slotPhrase struct {
		name   models.ProductSlot
		phrase string
	}
	searched := []slotPhrase{
		{models.SlotTop, slots.Top},
		{models.SlotBottom, slots.Bottom},
		{models.SlotAccessory, slots.Accessory},
		{models.SlotShoe, slots.Shoe},
	}
	// a one-piece that is never searched can have any phrase, since the outfit leaves that slot empty
	if includeOnePieces {
		searched = append(searched, slotPhrase{models.SlotOnePiece, slots.OnePiece})
	}
	for _, slot := range searched {
		// the embedder rejects blank text, even though an outfit can leave the top and bottom empty when it wears a one-piece
		if slot.phrase == "" {
			return ExpandedAnswers{}, fmt.Errorf("%w: %s phrase is blank", ErrInvalidOutput, slot.name)
		}
		if length := utf8.RuneCountInString(slot.phrase); length > maxPhraseLength {
			return ExpandedAnswers{}, fmt.Errorf("%w: %s phrase is %d characters, more than %d", ErrInvalidOutput, slot.name, length, maxPhraseLength)
		}
	}
	return normalized, nil
}

// lowercaseTags lowercases every tag and never returns nil, so an empty list stays an empty JSON array and not null
func lowercaseTags(tags []string) []string {
	lowered := make([]string, 0, len(tags))
	for _, tag := range tags {
		lowered = append(lowered, strings.ToLower(tag))
	}
	return lowered
}

// dotprompt splits the rendered prompt on its markers, so one inside an answer would add messages or media
func stripDotpromptMarkers(answer string) string {
	// one pass can reassemble a marker from pieces around another, such as "<<<dotprom<<<dotprompt:pt:"
	for strings.Contains(answer, dotpromptMarker) {
		answer = strings.ReplaceAll(answer, dotpromptMarker, "")
	}
	return answer
}
