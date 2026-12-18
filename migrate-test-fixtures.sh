#!/bin/bash
# Migrate test fixtures to use makeAiView

cd "$(dirname "$0")"

# Function to add import and migrate view literals
migrate_file() {
  local file=$1
  echo "Migrating $file..."
  
  # Add makeAiView import if not present
  if ! grep -q "makeAiView" "$file"; then
    # Find the last import line and add after it
    sed -i "/^import.*from.*vitest/a import { makeAiView, makeCard } from './__testutils__';" "$file"
  fi
  
  # For decide-draw tests (13 cards, drawnCard: null)
  if [[ "$file" == *"decide-draw"* ]]; then
    # Replace view literals with makeAiView for 13-card tests
    sed -i 's/const view: AiView = {$/const view = makeAiView({/g' "$file"
    sed -i 's/^\s*wildRank:.*,$/      wildRank: &,\n      drawnCard: null,/g' "$file"
  fi
  
  # For decide-discard tests (need drawnCard from hand)
  if [[ "$file" == *"decide-discard"* ]]; then
    # For 14-card fixtures, set drawnCard to last card in hand array
    # This is a manual step - add drawnCard: hand[hand.length - 1] || null
    echo "  Note: $file needs manual drawnCard assignment for 14-card tests"
  fi
}

# Migrate all test files with AiView literals
for file in src/ai/__tests__/decide-*.test.ts; do
  if [ -f "$file" ]; then
    migrate_file "$file"
  fi
done

echo "Migration script complete. Manual review required for decide-discard.test.ts"
