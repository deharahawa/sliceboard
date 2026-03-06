# SliceBoard - TODO & External Configurations

Dê um check nestes itens localmente antes de iniciar a aplicação de vez para uso em produção ou testes reais.

## 1. Banco de Dados (Neon Serverless Postgres + Branches)

> **Estratégia:** 1 Projeto Neon, múltiplas branches. Free Tier suportado ✅

- [ ] Crie (ou acesse) seu Project no [Neon Dashboard](https://console.neon.tech/).
- [ ] Crie uma branch chamada **`dev`** derivada de `main` (Branches → New Branch).
- [ ] Copie a **Connection String** da branch `dev` (botão "Connect" na branch).
- [ ] Cole em `.env` como valor de `DATABASE_URL` (formato `postgresql://...neon.tech/...?sslmode=require`).
- [ ] Rode a migration para criar as tabelas na branch `dev`:
  ```bash
  npx drizzle-kit push
  ```
- [ ] Para **produção (Vercel)**: no painel do Vercel, configure `DATABASE_URL` com a connection string da branch **`main`** do Neon.
- [ ] Para **promover dev → main**: no Neon Dashboard, branch `dev` → **"Merge into main"**.

> 💡 **Slice 4:** rode o SQL abaixo na branch `dev` (ou deixe o `drizzle-kit push` fazer automaticamente):
>
> ```sql
> ALTER TABLE slice_board.cards ADD COLUMN IF NOT EXISTS real_hours INTEGER;
> ```

## 2. Local AI Setup (LM Studio) - 🔥 CRÍTICO PARA O SLICE 2 E 3

- [ ] Baixe e instale o [LM Studio](https://lmstudio.ai/).
- [ ] Faça o download de um modelo rápido e eficiente em instruções (Sugestão: `Qwen 2.5 Coder 7B` ou `Llama 3 8B Instruct`). Modelos muito pequenos podem falhar em _Function Calling_ na Slice 3.
- [ ] Vá até a tab "Local Server" na interface do LM Studio.
- [ ] **IMPORTANTE:** Inicie o servidor. Verifique se ele está rodando na porta correta: `http://localhost:1234/v1`. O Next.js baterá exclusivamente aqui.
- [ ] Na configuração do servidor do LM Studio, ative o CORS e verifique se o modelo está carregado na RAM.
