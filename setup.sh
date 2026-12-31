#!/usr/bin/env bash
set -e

echo "🌊 Setting up Solana Yield Agent..."

if [ ! -f .env ]; then
  cp .env.example .env
  echo "✓ Created .env from example – please edit it"
else
  echo "✓ .env already exists"
fi

npm install

echo ""
echo "Done! Next steps:"
echo "  1. Edit .env (keep MODE=simulate for safety)"
echo "  2. npm run dev          # single cycle"
echo "  3. npm run scan         # scan only"
echo "  4. npm run agent        # continuous loop"
