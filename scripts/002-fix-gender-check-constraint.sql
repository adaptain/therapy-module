-- Fix grammatical_gender CHECK constraint to accept canonical values
-- This unblocks sign-up which sends 'male', 'female', 'neutral'

-- Drop the old constraint
ALTER TABLE public.profiles
DROP CONSTRAINT IF EXISTS profiles_grammatical_gender_check;

-- Add new constraint with canonical values (also accepts legacy m/f/n for existing data)
ALTER TABLE public.profiles
ADD CONSTRAINT profiles_grammatical_gender_check
CHECK (grammatical_gender IS NULL OR grammatical_gender IN ('male', 'female', 'neutral', 'm', 'f', 'n'));

-- Migrate any existing 'm', 'f', 'n' values to canonical form (optional cleanup)
-- UPDATE public.profiles SET grammatical_gender = 'male' WHERE grammatical_gender = 'm';
-- UPDATE public.profiles SET grammatical_gender = 'female' WHERE grammatical_gender = 'f';
-- UPDATE public.profiles SET grammatical_gender = 'neutral' WHERE grammatical_gender = 'n';
