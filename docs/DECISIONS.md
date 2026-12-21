# Decisions

Structural calls, newest last. Each entry has a date and the reason.

## 2026-12-21: Hide a missing or zero price

A stored price of 0 was shown as "Frá 0 kr." when the maximum was higher. Zero is treated as missing. The card shows a price only when the source stated a positive amount. The site does not call a listing free from a zero or a missing price.

## 2026-12-21: Ongoing listings stop at their end date

"Í gangi núna" could keep a show whose end date had passed if a later occurrence was still stored. The rail now drops an item whose `range_end` is before today. An end date in another year includes the year, so "til 12. des." is not read as a date that has already passed.

## 2026-12-21: One Sambíóin chip per minute

The showtime parser now treats two cards in the same cinema at the same minute as one showing. The listing also drops a repeated start time before the chips are drawn.

## 2026-12-21: Date lists keep thin cards, lower down

A date-sorted list still shows every matching event. When two events start at the same time, the one with a picture and a stated price comes first. Day lists use the same tie break after importance.
