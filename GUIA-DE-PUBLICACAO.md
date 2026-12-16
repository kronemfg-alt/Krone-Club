# Krone Club: como colocar no ar

O app já está pronto e testado. Para ele funcionar na internet são **3 contas grátis** e uns **30 minutos**. Faça na ordem.

> Você vai precisar de: um e-mail da marca (ex.: contato@krone…), acesso ao DNS do seu domínio (onde você comprou o domínio) se quiser um link próprio.

---

## 1. Supabase (banco de dados, login e fotos)

1. Crie uma conta em **supabase.com** e clique em **New project**.
   - Nome: `krone-club`
   - Região: **South America (São Paulo)**
   - Guarde a senha do banco em lugar seguro.
2. Quando o projeto abrir, vá em **SQL Editor → New query**, cole **todo** o conteúdo do arquivo
   `supabase/migrations/20261216000000_krone_club.sql` e clique em **Run**. Deve aparecer "Success".
3. **Authentication → Sign In / Providers → Email**:
   - Email ligado, **Confirm email** ligado.
   - *Email OTP Length*: **6** · *Email OTP Expiration*: **3600**.
4. **Authentication → Emails → Templates**. Em **Magic Link** e em **Confirm signup**:
   - Assunto: `Krone Club · {{ .Token }}`
   - Corpo: cole o conteúdo de `supabase/templates/codigo.html` (ele já muda de idioma sozinho).
5. **E-mail de envio (obrigatório)**. O e-mail padrão do Supabase só envia para a sua própria equipe e tem limite muito baixo, então os membros **não receberiam o código**. Use o Resend (grátis até 3.000 e-mails/mês):
   - Crie conta em **resend.com**, adicione seu domínio e siga os passos de DNS que ele mostra.
   - Crie uma *API key*.
   - No Supabase: **Authentication → Emails → SMTP Settings → Enable custom SMTP**:
     Host `smtp.resend.com` · Port `465` · User `resend` · Password = sua API key · Sender `codigo@seudominio` · Sender name `Krone Club`.
   - **Authentication → Rate Limits**: aumente *emails per hour* para **200**.
6. **Authentication → URL Configuration → Site URL**: coloque o link final do app (ex.: `https://club.krone.com.br`). Volte aqui se o link mudar.
7. **Project Settings → API**: copie a **Project URL** e a chave **anon / publishable**. Você vai usar no passo 2.

## 2. Hospedagem (deixa o app no ar)

Recomendo a **Netlify**: o plano grátis permite uso comercial. (A Vercel também funciona, mas o plano grátis dela é só para uso pessoal; para marca é o plano Pro, US$20/mês.)

1. Crie conta em **netlify.com** entrando com o GitHub.
2. **Add new site → Import an existing project → GitHub** e escolha o repositório `krone-club`.
3. As configurações já vêm prontas (arquivo `netlify.toml`). Em **Environment variables**, adicione:
   - `VITE_SUPABASE_URL` = a Project URL do passo 1.7
   - `VITE_SUPABASE_ANON_KEY` = a chave anon/publishable do passo 1.7
4. Clique em **Deploy**. Em 1 minuto você recebe um link `https://….netlify.app`.

**Link próprio (opcional, recomendado):** em **Domain management → Add a domain**, digite `club.seudominio.com.br` e crie no seu DNS o registro **CNAME** que a Netlify indicar. O HTTPS é automático.

Depois de ter o link final, atualize o **Site URL** do passo 1.6.

## 3. Primeiro acesso: você vira admin

1. Abra o link, escolha o idioma e **faça a entrada você primeiro**. **O primeiro cadastro vira admin automaticamente.**
2. Em **Perfil → Painel admin** você:
   - vê todos os membros e as respostas da entrada (e exporta em CSV);
   - ajusta as datas e o prêmio da season (ela começa no dia em que você rodou o passo 1.2 e dura 90 dias);
   - encerra a season e abre a próxima.
3. Para dar o selo **Krone Sponsored** a um evento, abra o evento na aba Eventos. Para apagar posts, use **Apagar** nas Salas.
4. Edite o e-mail de contato da política de privacidade em `src/screens/Privacy.tsx` (linha `CONTACT_EMAIL`).

Para dar admin a outra pessoa: Supabase → **Table Editor → profiles**, ache a pessoa e marque `is_admin` como `true`.

## 4. Antes de postar no Instagram (checklist)

- [ ] Entrei pelo celular, recebi o código por e-mail e passei pela análise.
- [ ] Fiz um check-in com foto.
- [ ] Um amigo entrou pelo meu link de indicação e eu ganhei +50 pontos.
- [ ] Criei um evento e confirmei presença.
- [ ] Testei "Adicionar à tela de início" no iPhone (Safari → Compartilhar) e no Android (Chrome → menu).
- [ ] Ajustei datas e prêmio da Season 01 no Painel admin.

## Custos

Tudo começa grátis. Quando crescer:
- **Supabase**: o grátis aguenta ~500 MB de dados e 1 GB de fotos (≈ 5 mil check-ins). Projetos grátis **pausam após 7 dias sem uso**. Com membros ativos isso não acontece, mas para a marca vale o plano **Pro (US$25/mês)**.
- **Resend**: grátis até 3.000 e-mails/mês.
- **Netlify**: grátis para começar.

## Para quem for mexer no código

```bash
npm install
npx supabase start      # banco local (precisa de Docker)
npm run dev             # app em http://127.0.0.1:5173
```

Os e-mails locais aparecem em http://127.0.0.1:54324. As traduções ficam em `src/lib/i18n.ts`.
