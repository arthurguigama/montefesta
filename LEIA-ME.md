# MontaFesta — Fase 1

Sistema para lojas de Pegue e Monte: várias lojas no mesmo sistema, cada uma vendo só os próprios dados.

## O que tem nesta fase
- **Cadastro e login**: criar conta, entrar, esqueci minha senha
- **Começar**: a pessoa cria a loja (com 7 dias de teste) ou entra numa loja com um código de convite
- **Acervo e orçamento**: cadastrar, editar e excluir peças; preço por festa calculado automaticamente; retorno do investimento; orçamento com frete, montagem e desconto; envio pelo WhatsApp ou copiar texto
- **Importar backup**: traz as peças do arquivo .json do app antigo (o da Criativa)
- **Equipe**: até 3 pessoas por loja. O dono gera códigos de convite e escolhe o acesso: *Editor* (altera tudo) ou *Só consulta* (vê, mas não altera)
- **Minha loja**: nome, WhatsApp e cidade; mostra a situação do teste

Fica para as próximas fases: pedidos, agenda, pagamentos, catálogo online, contrato em PDF, relatórios e cobrança da assinatura.

## Estrutura
```
supabase/schema.sql      banco de dados completo (tabelas, segurança, funções)
src/pages/               telas (Entrar, Cadastro, Comecar, Acervo, Equipe, Empresa…)
src/components/          peças de tela reutilizáveis (botões, modais, orçamento…)
src/context/AuthContext  login e dados da loja da pessoa logada
src/lib/                 conexão com o Supabase, cálculos e formatação
```

---

## Passo a passo para colocar no ar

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
