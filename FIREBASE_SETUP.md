# Guia Passo a Passo — Ativar Nuvem Google (Firebase) em 5 Minutos

O código do **Bilio (v2.1.0)** já está 100% integrado com **Firebase Authentication (Login com Google)** e **Cloud Firestore (Sincronização em Tempo Real)** — plano gratuito (**Spark Plan**, sem cartão de crédito).

Siga estas 5 etapas rápidas para ligar a nuvem no seu GitHub Pages:

---

## 1. Crie seu projeto grátis no Firebase
1. Acesse [console.firebase.google.com](https://console.firebase.google.com/) e faça login com sua conta Google.
2. Clique em **Criar um projeto** (ex.: `mtg-match-tracker`).
3. Pode desativar o Google Analytics (opcional) e clique em **Criar projeto**.

---

## 2. Ative o Login com Google
1. No menu lateral esquerdo, clique em **Criação (Build) → Authentication**.
2. Clique em **Vamos começar (Get started)**.
3. Em **Sign-in method**, clique em **Google**.
4. Ligue a chave **Ativar (Enable)**, escolha seu e-mail de suporte e clique em **Salvar**.

### Autorize o domínio do seu GitHub Pages (obrigatório!)
5. Ainda dentro de **Authentication**, abra a aba **Configurações (Settings) → Domínios autorizados (Authorized domains)**.
6. Clique em **Adicionar domínio** e coloque o domínio do seu GitHub Pages, por exemplo:
   ```text
   usebilio.github.io
   ```
   *(Sem `https://` e sem barra no final — apenas o domínio!)*

---

## 3. Crie o banco Cloud Firestore e proteja os dados
1. No menu lateral esquerdo, clique em **Criação (Build) → Firestore Database**.
2. Clique em **Criar banco de dados**.
3. Escolha a região mais próxima (ex.: `southamerica-east1 (São Paulo)`).
4. Escolha **Iniciar no modo de produção** e clique em **Criar**.
5. Abra a aba **Regras (Rules)** no topo do Firestore, apague o conteúdo padrão, cole todo o conteúdo do arquivo [`firestore.rules`](./firestore.rules) deste repositório e clique em **Publicar (Publish)**.

> **Por que isso é seguro?** A regra exige `request.auth.uid == userId`, garantindo que **cada jogador só consegue ler e alterar os próprios dados**. Nem você nem outros colegas conseguem ver ou editar a conta um do outro.

---

## 4. Copie as chaves do Web App para o código
1. Clique no ícone de **engrenagem ⚙️** ao lado de *Visão geral do projeto* → **Configurações do projeto**.
2. Role até **Seus aplicativos** e clique no ícone **`</>` (Web)**.
3. Dê um apelido (ex.: `MTG Tracker Web`), deixe *Firebase Hosting* desmarcado e clique em **Registrar app**.
4. O Firebase vai mostrar um bloco `firebaseConfig` com 6 campos (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
5. Abra o arquivo **`src/core/cloud/firebase.config.js`** neste repositório e cole os 6 valores dentro de `FIREBASE_CONFIG`:

```js
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSy...',
  authDomain: 'seu-projeto.firebaseapp.com',
  projectId: 'seu-projeto',
  storageBucket: 'seu-projeto.firebasestorage.app',
  messagingSenderId: '1234567890',
  appId: '1:1234567890:web:abcdef123456'
};
```

> **A chave `apiKey` do Firebase pode ficar no GitHub público?**
> **Sim!** No Firebase Web, o `firebaseConfig` é apenas o identificador público do app (equivalente ao endereço da porta). Quem protege os dados de verdade são as **Regras do Firestore (`firestore.rules`)** + os **Domínios Autorizados**.

---

## 5. Suba no GitHub e teste!
1. Suba os arquivos atualizados (incluindo o `src/core/cloud/firebase.config.js` preenchido) para o seu repositório no GitHub.
2. Abra o seu link do GitHub Pages — o botão **`G Entrar`** já aparecerá automaticamente no topo e na tela inicial!
3. **Se você já tem suas 212 partidas salvas no navegador ou no `.json`:**
   - Entre com sua conta Google: na 1ª vez que você logar, o app **sobe automaticamente as partidas locais que já estiverem no navegador para a sua nuvem** (ou importe seu `.json` no Hub de Dados estando logado — ele sincroniza tudo na nuvem em 1 segundo!).
4. Abra no celular e entre com a mesma conta Google: todas as partidas, decks, apelidos, cores e tema sincronizam em tempo real!
