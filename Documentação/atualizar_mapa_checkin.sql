-- Somente para bancos antigos que ainda não possuem os campos do mapa/check-in.
BEGIN;
ALTER TABLE public.Iniciativa
  ADD COLUMN IF NOT EXISTS latitude NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS longitude NUMERIC(9,6),
  ADD COLUMN IF NOT EXISTS codigo_checkin UUID DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS checkin_aberto BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE public.Iniciativa SET codigo_checkin=gen_random_uuid() WHERE codigo_checkin IS NULL;
ALTER TABLE public.Iniciativa ALTER COLUMN codigo_checkin SET DEFAULT gen_random_uuid(), ALTER COLUMN codigo_checkin SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS iniciativa_codigo_checkin_uq ON public.Iniciativa(codigo_checkin);
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='iniciativa_coordenadas_validas' AND conrelid='public.iniciativa'::regclass) THEN
    ALTER TABLE public.Iniciativa ADD CONSTRAINT iniciativa_coordenadas_validas CHECK (
      (latitude IS NULL AND longitude IS NULL) OR
      (latitude IS NOT NULL AND longitude IS NOT NULL AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
    );
  END IF;
END $$;
COMMIT;
