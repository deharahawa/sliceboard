# SliceBoard 🍕

Vertical Slices Kanban com IAs Autônomas Locais atuando como PMs e Trabalhadores no seu fluxo de desenvolvimento Agile modernizado.

## Requisitos

- Node.js 20+
- Uma instância local rodando o servidor do [LM Studio](https://lmstudio.ai/) ativada em `localhost:1234`.
- Uma connection string de PostgreSQL (Fortemente recomendado o uso de [Neon](https://neon.tech/) para a estratégia "Scale to Zero").

## Como Rodar Localmente

1. **Instale as dependências**

   ```bash
   npm install
   ```

2. **Configuração de Ambiente**
   Edite o arquivo `.env` na raiz do projeto com os dados do seu banco:

   ```env
   DATABASE_URL="postgres://seu-banco-aqui..."
   ```

3. **Migração do Banco de Dados**
   Nós utilizamos Drizzle ORM. Para instanciar as tabelas estritamente isoladas sob o schema `slice_board`:

   ```bash
   npx drizzle-kit push
   ```

4. **Inicie a Inteligência Artificial (LM Studio) - O Cérebro do PM Agent**
   No seu LM Studio, aba _Local Server_, escolha o seu LLM (Llama 3, Qwen, etc) e clique em "Start Server".
   - A nossa ponte de IA nativa (`src/lib/ai.ts` criada no Slice 2) baterá diretamente na rota OpenAI compatível em `http://localhost:1234/v1/chat/completions`. Sem isso ligado, o Playground do PM falhará a conexão.

5. **Subindo o Next.js**
   ```bash
   npm run dev
   ```
   Acesse a aplicação operando sobre a matriz Drag-and-Drop em: [http://localhost:3000](http://localhost:3000)
