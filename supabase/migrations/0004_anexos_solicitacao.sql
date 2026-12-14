-- Fotos e vídeos anexados ao pedir organização/retirada (para a equipe ver o que precisa ser feito/retirado).
-- Formato: [{"path":"solicitacoes/<id>/<arquivo>","tipo":"foto"|"video"}]
alter table solicitacoes add column if not exists anexos jsonb not null default '[]'::jsonb;
