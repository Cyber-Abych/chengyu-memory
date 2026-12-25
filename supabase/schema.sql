create table if not exists public.chengyu (
  id uuid primary key default gen_random_uuid(),
  position bigint generated always as identity unique,
  chengyu text not null unique check (char_length(chengyu) between 2 and 16),
  pinyin text not null check (char_length(pinyin) between 1 and 100),
  meaning text not null check (char_length(meaning) between 1 and 200),
  memory text not null check (char_length(memory) between 1 and 240),
  image text not null default '💡' check (char_length(image) <= 16),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) default auth.uid()
);

create table if not exists public.collection_admins (
  email text primary key check (char_length(email) between 3 and 320)
);

alter table public.chengyu enable row level security;
alter table public.collection_admins enable row level security;

grant usage on schema public to anon, authenticated;
revoke all on public.chengyu from anon, authenticated;
revoke all on public.collection_admins from anon, authenticated;
grant select on public.chengyu to anon, authenticated;
grant insert on public.chengyu to authenticated;
grant usage, select on sequence public.chengyu_position_seq to authenticated;
grant select on public.collection_admins to authenticated;

drop policy if exists "chengyu is readable by everyone" on public.chengyu;
create policy "chengyu is readable by everyone"
  on public.chengyu
  for select
  to anon, authenticated
  using (true);

drop policy if exists "only collection admins can add chengyu" on public.chengyu;
create policy "only collection admins can add chengyu"
  on public.chengyu
  for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1
      from public.collection_admins as admins
      where admins.email = (select auth.jwt() ->> 'email')
    )
  );

drop policy if exists "admins can read their own entry" on public.collection_admins;
create policy "admins can read their own entry"
  on public.collection_admins
  for select
  to authenticated
  using (email = (select auth.jwt() ->> 'email'));

insert into public.chengyu (chengyu, pinyin, meaning, memory, image)
values
  ('一举两得', 'yī jǔ liǎng dé', 'Одним делом получить две выгоды', 'Один взмах — и поймал сразу две рыбки.', '🎣🐟🐟'),
  ('坚持不懈', 'jiān chí bù xiè', 'Упорно продолжать, не сдаваться', 'Снова и снова толкай тяжёлый камень в гору.', '🧗‍♂️⛰️'),
  ('半途而废', 'bàn tú ér fèi', 'Бросить дело на полпути', 'Поднимись на половину лестницы — и развернись назад.', '🪜↩️'),
  ('画蛇添足', 'huà shé tiān zú', 'Сделать лишнее, добавив ненужное', 'Нарисовал змею — и зачем-то пририсовал ей ноги.', '🐍🦵'),
  ('持之以恒', 'chí zhī yǐ héng', 'Долго и регулярно продолжать заниматься', 'Капля падает каждый день — и постепенно наполняет чашу.', '💧📅'),
  ('一鸣惊人', 'yī míng jīng rén', 'Вдруг добиться выдающегося, удивительного успеха', 'Неизвестная птичка вдруг громко запела и всех удивила.', '🐦🎤'),
  ('水滴石穿', 'shuǐ dī shí chuān', 'При терпении и постоянстве даже трудное дело будет выполнено', 'Капля за каплей вода просверливает камень.', '💧🪨'),
  ('盲人摸象', 'máng rén mō xiàng', 'Судить о целом по одной части и не понимать целого', 'Слепые ощупывают слона по разным частям и спорят о том, кто прав.', '🙅🐘'),
  ('拔苗助长', 'bá miáo zhù zhǎng', 'Спешить ускорить рост и из-за этого навредить результату', 'Крестьянин тянет ростки вверх — те слабеют и засыхают.', '🌱⬆️'),
  ('望梅止渴', 'wàng méi zhǐ kě', 'Облегчить желание или жажду воображаемой отрадой', 'Видя воображаемые сливы, путник временно перестаёт чувствовать жажду.', '🧔🌳')
on conflict (chengyu) do nothing;

-- After running this file, add the owner's sign-in email in the SQL editor:
-- insert into public.collection_admins (email) values ('you@example.com')
-- on conflict (email) do nothing;
