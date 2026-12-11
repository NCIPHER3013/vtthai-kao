-- Correct six Vermont ordering categories without changing prices or modifiers.
do $vt_category$
declare
    item record;
    hit public.menus%rowtype;
begin
    for item in select * from (values
        ('Green Curry', 'Soup', 'Curries'),
        ('Panang Curry', 'Soup', 'Curries'),
        ('Red Curry', 'Soup', 'Curries'),
        ('Yellow Curry', 'Soup', 'Curries'),
        ('Pla Lui Suan', 'Stir-fry', 'Fish'),
        ('Pla Sarm Rod (Three Flavour Sauce)', 'Stir-fry', 'Fish')
    ) as changes(title, old_category, new_category)
    loop
        if not exists (select 1 from public.menu_categories where name = item.new_category) then
            raise exception 'Missing destination category: %', item.new_category;
        end if;
        select * into strict hit from public.menus where title = item.title and available is true for update;
        if hit.category = item.new_category then continue; end if;
        if hit.category is distinct from item.old_category then
            raise exception 'Unexpected category for %', item.title;
        end if;
        update public.menus set category = item.new_category where id = hit.id;
    end loop;
end
$vt_category$;
