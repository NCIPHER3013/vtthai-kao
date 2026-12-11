update public.menus as m
set customizations = (
  select coalesce(jsonb_agg(g.value order by g.ordinality), '[]'::jsonb)
         || case
              when position('add fried egg +$4.' in lower(coalesce(m.description, ''))) > 0
                and not coalesce(bool_or(
                  exists (select 1 from jsonb_array_elements(
                    case when jsonb_typeof(g.value->'options') = 'array' then g.value->'options' else '[]'::jsonb end
                  ) as o where lower(btrim(o->>'name')) = 'fried egg')
                ), false)
              then '[{"name":"Add fried egg","required":false,"multiple":false,"options":[{"name":"Fried Egg","priceAdjustment":4}]}]'::jsonb
              else '[]'::jsonb
            end
  from jsonb_array_elements(
    case when jsonb_typeof(m.customizations) = 'array' then m.customizations else '[]'::jsonb end
  ) with ordinality as g(value, ordinality)
  where lower(btrim(coalesce(g.value->>'name', ''))) not in ('optional extras', 'add extra meat')
)
where (m.is_lunch_special is true or lower(split_part(btrim(m.category), ' ', 1)) = 'lunch');
