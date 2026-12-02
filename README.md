# EduControl — Gestão de Patrimônio Escolar

Aplicação web completa, responsiva e **100% baseada em serviços gratuitos** para controle patrimonial e inventário de uma instituição de ensino.

## Funcionalidades

- **Dashboard**: indicadores calculados em tempo real a partir do Firestore (total, em uso, manutenção, disponíveis, baixados e valor estimado), 5 gráficos interativos (Recharts), movimentações recentes e alertas automáticos.
- **Patrimônio**: cadastro completo com código patrimonial único garantido no backend, pesquisa, filtros combinados, ordenação, paginação e tela de detalhes com histórico de movimentações e manutenções.
- **Categorias**: cadastro, edição, ativação/inativação e proteção contra exclusão de categorias em uso.
- **Setores e Salas**: estrutura física da escola com contagem de bens por sala e visualização dos patrimônios alocados em cada ambiente.
- **Movimentações**: transferência atômica entre salas com atualização automática da localização atual e histórico permanente e imutável.
- **Inventário Físico**: conferência guiada por escola, setor, sala ou categoria, marcação por item (encontrado, não encontrado, divergência, avaliação), barra de progresso e histórico fechado.
- **Manutenções**: solicitações de manutenção com controle de status, custo (R$), datas (DD/MM/AAAA) e atualização automática da situação do bem.
- **Relatórios**: 12 relatórios gerenciais com filtros e exportação local (gratuita, no navegador) em **PDF**, **Excel (.xlsx)** e **CSV**.
- **Usuários e Auditoria**: perfis **Administrador** e **Consulta** validados no frontend e nas regras do Firestore (`firestore.rules`), criação de usuários sem cadastro público e trilha de auditoria (`auditLogs`).
- **Configurações**: dados institucionais da escola usados no cabeçalho e nos relatórios.

---

## Tecnologias Utilizadas (100% Gratuitas)

- **Frontend**: React 18, Vite, JavaScript, Tailwind CSS, Lucide React, React Router, Recharts, jsPDF + autoTable, SheetJS (`xlsx`).
- **Backend / Banco**: Firebase Authentication (e-mail e senha) e Cloud Firestore (plano gratuito **Spark**).
- **Hospedagem**: Firebase Hosting (plano gratuito Spark), ou Cloudflare Pages / GitHub Pages.
- **Não utiliza**: Firebase Storage, APIs pagas, serviços com assinatura, QR Code ou upload de fotos.

---

## 1. Pré-requisitos

- [Node.js](https://nodejs.org/) 18 ou superior (inclui `npm`).
- Conta no [Firebase Console](https://console.firebase.google.com/) no projeto `inventario-escolar-f328c` (plano **Spark — gratuito**, sem faturamento habilitado).

---

## 2. Configurar o Firebase

No [Firebase Console](https://console.firebase.google.com/), abra o projeto **inventario-escolar-f328c** e faça:

1. **Ativar Authentication (E-mail e Senha)**:
   - Menu lateral: **Criação (Build) → Authentication → Vamos começar**.
   - Na aba **Sign-in method**, clique em **E-mail/senha**, ative **E-mail/senha** e clique em **Salvar**.
2. **Criar banco Cloud Firestore**:
   - Menu lateral: **Criação (Build) → Firestore Database → Criar banco de dados**.
   - Escolha a localização (ex.: `southamerica-east1` — São Paulo) e inicie em **modo de produção**.
3. **Publicar as Regras de Segurança e Índices**:
   - Pelo terminal, na pasta do projeto:
     ```bash
     npx firebase-tools login
     npm run deploy:rules
     ```
   - *(Opcional manual)*: você também pode copiar o conteúdo de `firestore.rules` e colar em **Firestore Database → Regras → Publicar**.

---

## 3. Criar o Primeiro Administrador

Qualquer usuário cadastrado em **Authentication → Users** no Console do Firebase já consegue acessar e usar o sistema imediatamente:

1. No Console do Firebase, vá em **Authentication → Users → Adicionar usuário** e cadastre o e-mail e a senha desejados.
2. Faça login normalmente no EduControl com esse e-mail e senha.
3. No primeiro acesso, o sistema cria automaticamente o perfil em `users/{UID}` como **Administrador** ativo.
4. Depois, se quiser cadastrar usuários com perfil **Consulta** (somente leitura) ou desativar alguém, basta gerenciar pela tela **Usuários** dentro do próprio sistema.

---

## 4. Executar Localmente

O arquivo `.env` já está preenchido com as credenciais Web públicas do seu projeto `inventario-escolar-f328c`.

```bash
# Instalar dependências
npm install

# Rodar servidor de desenvolvimento
npm run dev
```

Acesse `http://localhost:5173` e faça login com o administrador criado no passo 3.

---

## 5. Publicar Gratuitamente (Vercel ou Firebase Hosting)

### Opção A — Vercel (recomendado com GitHub)

O arquivo `vercel.json` já está configurado com *rewrite* SPA (`/(.*) -> /index.html`) para evitar erro **404 ao atualizar a página (F5)** em qualquer rota.

1. No painel da [Vercel](https://vercel.com/), importe o repositório do GitHub.
2. Em **Environment Variables**, adicione todas as variáveis do arquivo `.env.example` (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`).
3. Clique em **Deploy**.
4. No **Firebase Console → Authentication → Settings → Domínios autorizados**, adicione o domínio gerado pela Vercel (ex.: `seu-projeto.vercel.app`).

### Opção B — Firebase Hosting

```bash
# Fazer login na CLI do Firebase (caso ainda não tenha feito)
npx firebase-tools login

# Gerar build de produção e publicar Hosting + Regras + Índices
npm run deploy
```

Ao final, o Firebase exibirá o endereço gratuito da aplicação:
`https://inventario-escolar-f328c.web.app`

---

## Limites do Plano Gratuito (Firebase Spark)

O sistema foi projetado com cache local persistente do Firestore para economizar leituras e operar dentro do plano gratuito **Spark** sem habilitar faturamento. Contudo, **a gratuidade não é ilimitada**. Principais cotas de referência do plano Spark:

- **Cloud Firestore**: 1 GiB de armazenamento, 50.000 leituras/dia, 20.000 escritas/dia e 20.000 exclusões/dia.
- **Firebase Hosting**: 10 GB de armazenamento e 360 MB/dia de transferência de dados.
- **Firebase Authentication**: uso gratuito para login com e-mail e senha dentro das cotas padrão.

Para uma única escola, essas cotas costumam atender confortavelmente ao uso diário. Caso a escola ultrapasse esses limites no futuro, será necessário reduzir o volume de consultas/uso ou migrar para outra infraestrutura gratuita.
