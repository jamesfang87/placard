-- Indexes for the hot client reads: owned cards, recent cards, and tradeable cards.

create index if not exists user_cards_owner_captured_idx
  on public.user_cards (owner_id, captured_at desc);

create index if not exists user_cards_captured_at_idx
  on public.user_cards (captured_at desc);

create index if not exists user_cards_for_trade_recent_idx
  on public.user_cards (captured_at desc)
  where is_for_trade;
