-- Publish existing Vermont drink records at Hampton Park's direct-order prices.
-- Leave lunch-combo rules and all standalone entrée listings untouched.
do $vt_drinks$
declare
    item record;
    hit public.menus%rowtype;
    target_price jsonb;
    matching_rows integer;
begin
    for item in select * from (values
        ('Coconut Drink', 6.00, 6.50, 'Chilled coconut drink.'),
        ('Green Milk Tea', 6.00, 7.50, 'Thai green milk tea served chilled.'),
        ('Pink Milk Tea', 6.00, 7.50, 'Thai pink milk tea served chilled.'),
        ('Strawberry Matcha', 7.00, 7.50, 'Iced strawberry matcha latte.')
    ) as drinks(title, takeaway, dine_in, description)
    loop
        select count(*) into matching_rows from public.menus
          where title = item.title and category = 'Drinks';
        if matching_rows <> 1 then
            raise exception 'Expected one Vermont drinks record for %', item.title;
        end if;
        select * into hit from public.menus
          where title = item.title and category = 'Drinks' for update;
        target_price := jsonb_build_object('takeaway', item.takeaway, 'dineIn', item.dine_in,
                                           'delivery', item.takeaway);

        if hit.available is distinct from true or hit.variants is not null then
            raise exception 'Review Vermont availability or variants for %', item.title;
        end if;
        if hit.prices = target_price and hit.description = item.description then continue; end if;
        if hit.prices is not null or hit.description is distinct from 'Choose 1 drink with the Lunch Combo ($19.90).' then
            raise exception 'Review existing Vermont pricing or description for %', item.title;
        end if;
        update public.menus set prices = target_price, description = item.description where id = hit.id;
    end loop;
end
$vt_drinks$;
