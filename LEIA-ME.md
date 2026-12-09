# MontaFesta — Fases 1 e 2

Sistema para lojas de Pegue e Monte: várias lojas no mesmo sistema, cada uma vendo só os próprios dados.

## O que tem nesta fase
- **Cadastro e login**: criar conta, entrar, esqueci minha senha
- **Começar**: a pessoa cria a loja (com 7 dias de teste) ou entra numa loja com um código de convite
- **Acervo e orçamento**: cadastrar, editar e excluir peças; preço por festa calculado automaticamente; retorno do investimento; orçamento com frete, montagem e desconto; envio pelo WhatsApp ou copiar texto
- **Importar backup**: traz as peças do arquivo .json do app antigo (o da Criativa)
- **Equipe**: até 3 pessoas por loja. O dono gera códigos de convite e escolhe o acesso: *Editor* (altera tudo) ou *Só consulta* (vê, mas não altera)
- **Minha loja**: nome, WhatsApp e cidade; mostra a situação do teste

### Fase 2
- **Reservar festa**: no orçamento, o botão *Reservar festa* vira um pedido numerado, com cliente, WhatsApp, datas e horários de retirada e devolução, e o sinal recebido
- **Disponibilidade por data**: ao escolher a data da festa, cada peça mostra quantas estão livres e em qual pedido está reservada; a reserva avisa e bloqueia conflitos (dá para forçar com "Reservar mesmo assim")
- **Pedidos**: lista com abas (em andamento, a receber, concluídos, cancelados) e busca
- **Página do pedido**: cliente retirou → registrar devolução (com conferência peça por peça) → devolvido; editar, cancelar, reabrir; pagamentos parciais; botões de WhatsApp (confirmação, cobrança, lembrete de devolução)
- **Peças em reparo**: o que volta com problema sai da disponibilidade até ser marcado como consertado
- **Agenda**: retiradas e devoluções dos próximos 14 dias, com alertas de atrasos
- **Pagamentos**: recebido no mês, festas do mês, o que falta receber e botão de cobrar
- **Importar do app antigo**: além das peças, traz o histórico de pedidos

Fica para as próximas fases: catálogo online, contrato em PDF, relatórios e cobrança da assinatura.

## Estrutura
```
supabase/schema.sql      banco da fase 1 (lojas, equipe, acervo)
supabase/fase2.sql       banco da fase 2 (pedidos, pagamentos, agenda) — rode depois do schema.sql
src/pages/               telas (Entrar, Cadastro, Comecar, Acervo, Equipe, Empresa…)
src/components/          peças de tela reutilizáveis (botões, modais, orçamento…)
src/context/AuthContext  login e dados da loja da pessoa logada
src/lib/                 conexão com o Supabase, cálculos e formatação
```

---

## Testar só pelo GitHub (sem instalar nada)

O GitHub monta e publica o site sozinho (GitHub Pages, grátis). Você só precisa do navegador.
> No plano grátis do GitHub, o Pages exige repositório **público**: o código fica visível, mas os dados ficam no Supabase, protegidos pelo login.

**1. Supabase** (projeto novo, separado da Criativa)
1. **New project** → nome `montafesta` → região São Paulo.
2. **SQL Editor → New query** → cole o `supabase/schema.sql` → **Run**. Depois, numa nova query, o `supabase/fase2.sql` → **Run**.
3. **Authentication → Sign In / Providers → Email**: deixe o cadastro **ligado** e **desligue Confirm email** (só para testar).
4. **Authentication → URL Configuration**:
   - **Site URL**: `https://SEU-USUARIO.github.io/montafesta/`
   - **Redirect URLs**: `https://SEU-USUARIO.github.io/montafesta/**`

**2. GitHub: criar o repositório e enviar os arquivos**
1. **New repository** → nome `montafesta` → **Public** → *Create repository*.
2. Clique em **uploading an existing file**. Abra a pasta `montafesta` do zip, selecione **tudo o que está dentro dela** (não a pasta em si) e arraste para a página → **Commit changes**.

**3. Configurar antes de publicar**
1. **Settings → Secrets and variables → Actions → New repository secret**. Crie dois:
   - `VITE_SUPABASE_URL` = Project URL do Supabase
   - `VITE_SUPABASE_ANON_KEY` = chave anon public
2. **Settings → Pages → Source**: escolha **GitHub Actions**.

**4. Publicar**
1. Veja se apareceu a pasta `.github` no repositório. Se **não** apareceu (o upload pelo navegador às vezes ignora pastas que começam com ponto):
   **Add file → Create new file** → no nome digite `.github/workflows/deploy.yml` → cole o conteúdo do arquivo `deploy.yml` que veio no zip → **Commit changes**.
2. Se a pasta já estava lá: aba **Actions** → *Publicar no GitHub Pages* → **Run workflow**.
3. Espere 1 a 2 minutos (bolinha verde). O site fica em `https://SEU-USUARIO.github.io/montafesta/`.

Sempre que você alterar um arquivo pelo GitHub, ele publica de novo sozinho.
Se a bolinha ficar vermelha, abra a execução, tire um print do erro e me mande.

---

## Passo a passo para colocar no ar (com o projeto no seu computador)

### 1. Criar o projeto no Supabase (separado do da Criativa)
1. Em https://supabase.com, clique em **New project**. Nome: `montafesta`. Região: **South America (São Paulo)**.
2. **SQL Editor → New query**: cole todo o `supabase/schema.sql` e clique em **Run**.

### 2. Configurar o login
Em **Authentication**:
1. **Sign In / Providers → Email**: deixe **Allow new users to sign up** **ligado** (agora qualquer loja pode se cadastrar).
2. **Confirm email**:
   - **Para testar agora**: desligue. O e-mail grátis do Supabase só envia para os membros da sua equipe no Supabase, e no máximo 2 por hora.
   - **Antes de abrir para clientes**: configure um envio de e-mail próprio (passo 6) e ligue de novo.
3. **URL Configuration**:
   - **Site URL**: o endereço do site (no começo, `http://localhost:5173`; depois, o da Vercel).
   - **Redirect URLs**: adicione `http://localhost:5173/**` e, depois, `https://SEU-SITE.vercel.app/**`.

### 3. Rodar no seu computador
Precisa do **Node.js 20 ou mais novo** (https://nodejs.org).
```bash
npm install
cp .env.example .env.local     # no Windows: copy .env.example .env.local
```
Abra o `.env.local` e cole a **Project URL** e a chave **anon public** (Supabase → Project Settings → API). Depois:
```bash
npm run dev
```
Abra http://localhost:5173.

### 4. Testar (roteiro rápido)
1. Crie uma conta → crie a loja → importe o backup da Criativa → monte um orçamento.
2. Em **Equipe**, gere um código "Só consulta".
3. Numa janela anônima, crie outra conta → **Tenho um convite** → digite o código. Confira que essa pessoa vê as peças mas não tem os botões de editar.
4. Numa terceira conta, crie **outra loja** e confira que ela não vê nada da primeira.

### 5. Publicar na internet (grátis)
1. Suba a pasta num repositório **novo** no GitHub (o `.env.local` não sobe, está no `.gitignore`).
2. Em https://vercel.com → **Add New → Project** → escolha o repositório.
3. Em **Environment Variables**, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
4. **Deploy**. Depois, coloque o endereço gerado na **Site URL** e nas **Redirect URLs** do Supabase (passo 2.3).

### 6. Antes de abrir para clientes: e-mail próprio
Configure um SMTP gratuito (ex.: Brevo ou Resend) em **Authentication → Emails → SMTP Settings** e ligue de novo o **Confirm email**. Sem isso, clientes não recebem confirmação de cadastro nem o link de "esqueci minha senha".

---

## Segurança (já testada)
- Cada loja só vê e altera os próprios dados. Isso é garantido pelo banco, não só pela tela.
- "Só consulta" não consegue criar, alterar nem excluir peças.
- Só o dono convida, muda acessos e remove pessoas.
- Plano e situação da assinatura não podem ser alterados pelo app (só pelo sistema de cobrança, na fase 5).
- Limite de 3 pessoas por loja.
- Nunca coloque a chave **service_role** no app ou no GitHub.
