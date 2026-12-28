# Web de economic (FinanceHom)

Panel de finanzas en Next.js. La API está en [aleRiki/backed_economic](https://github.com/aleRiki/backed_economic).

## Arrancar en local

1. Copia `.env.example` a `.env.local` y pon la dirección de tu API.
2. `npm install`
3. `npm run dev`

`NEXT_PUBLIC_API_BASE_URL` se lee al compilar: decide a qué API puede conectarse la página. Si falta al desplegar, la web no funcionará.

## Pruebas

```bash
npm test
npx tsc --noEmit
npx eslint app components lib
```

## Desplegar

Vercel publica al subir `master`. Publica antes la API: esta web envía campos que las versiones anteriores rechazan.
