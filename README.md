# Catálogo Digital — Anna Bolsas & Acessórios

Projeto independente de catálogo digital com React + Vite + TypeScript + Tailwind + Supabase, pronto para GitHub e Vercel.

## Recursos
- Catálogo responsivo com pesquisa, categorias e ordenação.
- Detalhes de produto, variações e disponibilidade.
- Carrinho e finalização de pedido via WhatsApp.
- Área administrativa protegida por Supabase Auth.
- CRUD de produtos e categorias, upload de imagens e configurações da loja.
- Banco de dados e políticas RLS incluídos em `supabase/schema.sql`.

## 1. Rodar localmente
Requer Node.js 20 ou superior.

```bash
npm install
cp .env.example .env
npm run dev
```

Sem Supabase configurado, a vitrine abre com produtos demonstrativos. O painel administrativo e a persistência exigem Supabase.

## 2. Configurar Supabase
1. Crie um projeto em https://supabase.com/.
2. Abra SQL Editor e execute todo o conteúdo de `supabase/schema.sql`.
3. Em Authentication > Users, crie o usuário administrador com e-mail e senha.
4. Copie Project URL e anon/public key em Project Settings > API.
5. Preencha `.env` com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
6. Configure `VITE_WHATSAPP_NUMBER` com DDI + DDD + número, somente dígitos (ex.: 5585999999999).
7. Reinicie `npm run dev`.

O bucket `product-images` é criado pelo SQL. As políticas permitem leitura pública e upload/alteração apenas para usuários autenticados. Não coloque `service_role` no navegador.

## 3. Publicar na Vercel
1. Envie o conteúdo desta pasta para um repositório GitHub.
2. Na Vercel, importe o repositório.
3. Framework Preset: Vite; Build Command: `npm run build`; Output Directory: `dist`.
4. Em Settings > Environment Variables, cadastre as três variáveis do `.env`.
5. Faça Deploy.

## 4. Primeiro acesso administrativo
Entre em `/admin` usando o e-mail e senha criados em Supabase Authentication. O cadastro público de usuários não é oferecido pelo site.

## 5. Personalização
No painel, altere nome, descrição, WhatsApp, pedido mínimo e mensagem de entrega. Cadastre suas próprias fotos, preços, categorias e variações. Os itens de demonstração são exemplos, substitua-os pelos produtos reais.

## Observações importantes
- Este é um projeto independente inspirado no formato de catálogo digital. Não copia código-fonte, marca, imagens ou conteúdo exclusivo do site de referência.
- O pedido é encaminhado ao WhatsApp; não há cobrança online integrada nesta versão.
- Antes de vender, teste o fluxo de pedido, estoque, número de WhatsApp e políticas de privacidade.
