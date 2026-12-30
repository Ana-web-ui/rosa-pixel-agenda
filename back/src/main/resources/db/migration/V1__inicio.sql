create table usuario (
  id uuid primary key,
  nome varchar(80) not null,
  email varchar(254) not null unique,
  senha_hash varchar(100),            -- vazio em quem entra só com Google
  google_id varchar(255) unique,
  criado_em timestamp with time zone not null
);

create table perfil (
  usuario_id uuid primary key references usuario (id) on delete cascade,
  respostas text not null,            -- JSON: {"melhor_horario": ["Manhã"], ...}
  respondido_em timestamp with time zone not null
);

create table tarefa (
  id uuid primary key,
  usuario_id uuid not null references usuario (id) on delete cascade,
  titulo varchar(160) not null,
  primeiro_passo varchar(200) not null,
  dia date,
  hora time,
  peso integer not null,              -- 1 leve, 2 médio, 3 pesado
  feita_em timestamp with time zone,
  criada_em timestamp with time zone not null
);
create index tarefa_usuario on tarefa (usuario_id);

create table tarefa_passo (
  tarefa_id uuid not null references tarefa (id) on delete cascade,
  posicao integer not null,
  texto varchar(200) not null,
  feito boolean not null,
  primary key (tarefa_id, posicao)
);
