package models

type ReactionKind string

const (
	ReactionLike    ReactionKind = "like"
	ReactionDislike ReactionKind = "dislike"
	ReactionSave    ReactionKind = "save"
)

type ReactionCounts struct {
	Like    int `json:"like"`
	Dislike int `json:"dislike"`
	Save    int `json:"save"`
}
