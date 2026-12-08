package repository

// Temporary showcase exclusions from the December 8 Shopify gallery review. Both totes retain a
// white block inside the handles. Donna shows a mannequin, Claire a rack, and the Heirloom scarf
// a studio backdrop. The gift card and pet sweater aren't outfit pieces.
const showcasePick = `(p.shopify_id IS NULL OR p.shopify_id NOT IN (
	6171258847404, 8658965725356, 7628027723948, 7800523456684, 8464491446444, 7024526950572, 7730438897836
))`

// Prefer the reviewed Shopify media for the showcase. Media IDs are unique across products.
// All other photos retain their synced order, including those on previously saved pieces.
const showcaseImageOrder = `(pi.shopify_id IN (
	28109842907308, 28123740143788, 28124219998380, 28124329509036, 28124423192748,
	28125010002092, 28216746934444, 28582543949996, 28124926967980, 28123672510636,
	31698021286060, 28582740689068, 28582808092844, 28585242853548, 28585341780140,
	29017691357356, 28619138400428, 28618635935916, 41799624556716, 29017748865196,
	28618630889644, 28618889330860, 28618569384108, 28921155420332, 31306652713132,
	32018540003500, 32018804965548, 32996520100012, 32996516561068, 33691524628652,
	41797854199980, 41862750765228, 41886963925164, 41862866895020
)) DESC NULLS LAST, pi.position, pi.id`
