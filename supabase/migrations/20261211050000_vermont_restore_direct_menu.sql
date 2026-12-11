-- Vermont only: restore direct-order catalog items. Matching Hampton items use its
-- first-party menu prices. Vermont-only items use its original direct menu.
-- Bottled water is excluded because its direct price was not confirmed.
-- No stock recipes, lunch settings, delivery settings, or order rows changed.
do $vt_menu$
declare
    item record;
    hit public.menus%rowtype;
    proposed_price jsonb;
    proposed_groups jsonb;
    added_sort numeric;
begin
    perform pg_advisory_xact_lock(hashtext('vermont-20261211-direct-menu-restoration'));

    insert into public.menu_categories(name, sort_order)
    select c.name, c.sort_order
    from (values ('Side Dish', 13), ('Seafood', 7)) c(name, sort_order)
    where not exists (select 1 from public.menu_categories x where lower(x.name) = lower(c.name));

    update public.menus
    set category = 'Seafood'
    where title in ('Chili Prawn Jam', 'Chili Seafood') and category = 'Stir-fry'
      and is_lunch_special is not true;

    select coalesce(max(sort_order), 0) into added_sort from public.menus;
    for item in select * from jsonb_to_recordset($catalog$
[
  {
    "title": "Roti with Peanut Sauce",
    "category": "Side Dish",
    "description": "Flaky roti with our peanut sauce.",
    "take": 8,
    "dine": 10,
    "customizations": []
  },
  {
    "title": "Steamed Jasmine Rice",
    "category": "Side Dish",
    "description": null,
    "take": 6,
    "dine": 8,
    "customizations": []
  },
  {
    "title": "Coconut Rice",
    "category": "Side Dish",
    "description": null,
    "take": 7,
    "dine": 9,
    "customizations": []
  },
  {
    "title": "Large Peanut Sauce",
    "category": "Side Dish",
    "take": 11,
    "dine": 11,
    "description": "Large serve of peanut dipping sauce.",
    "customizations": []
  },
  {
    "title": "Large Chilli Oil",
    "category": "Side Dish",
    "take": 10,
    "dine": 10,
    "description": "Large serve of chilli oil.",
    "customizations": []
  },
  {
    "title": "Thai Milk Tea",
    "category": "Drinks",
    "description": "Traditional Thai iced milk tea.",
    "take": 6,
    "dine": 6.5,
    "customizations": []
  },
  {
    "title": "Lychee Soda",
    "category": "Drinks",
    "description": "Sparkling lychee-flavoured soda.",
    "take": 7,
    "dine": 7.5,
    "customizations": []
  },
  {
    "title": "Canned Soft Drink",
    "category": "Drinks",
    "description": "Choose Coke, Coke Zero or lemonade.",
    "take": 4.5,
    "dine": 4.5,
    "customizations": [
      {
        "name": "Drink",
        "required": true,
        "multiple": false,
        "options": [
          {
            "name": "Coke",
            "priceAdjustment": 0
          },
          {
            "name": "Coke Zero",
            "priceAdjustment": 0
          },
          {
            "name": "Lemonade",
            "priceAdjustment": 0
          }
        ]
      }
    ]
  },
  {
    "title": "Ginger Beer",
    "category": "Drinks",
    "description": "Soft drink.",
    "take": 6,
    "dine": 6,
    "customizations": []
  },
  {
    "title": "Gado Gado",
    "category": "Salads",
    "take": 18.9,
    "dine": 18.9,
    "description": "Steamed vegetables with egg, tofu and peanut sauce.",
    "customizations": []
  },
  {
    "title": "Yum Talay",
    "category": "Salads",
    "take": 22.9,
    "dine": 22.9,
    "description": "Spicy mixed seafood salad with lime and toasted rice.",
    "customizations": []
  },
  {
    "title": "Calamari Salad",
    "category": "Salads",
    "take": 21.9,
    "dine": 21.9,
    "description": "Calamari salad with lime and toasted rice.",
    "customizations": []
  },
  {
    "title": "Nuer Yang (BBQ Beef Rump)",
    "category": "Salads",
    "description": "Grilled beef rump with garlic, pepper and vegetables.",
    "take": 24.9,
    "dine": 25.9,
    "customizations": []
  },
  {
    "title": "Prawn Salad",
    "category": "Salads",
    "take": 22.9,
    "dine": 22.9,
    "description": "Spicy warm prawn salad with lime.",
    "customizations": []
  },
  {
    "title": "Duck Salad",
    "category": "Salads",
    "take": 25.9,
    "dine": 25.9,
    "description": "Roast duck salad with chilli, red onion and lime.",
    "customizations": []
  },
  {
    "title": "Stir Fried Red Chilli Paste",
    "category": "Stir-fry",
    "take": 19.9,
    "dine": 19.9,
    "description": "Stir-fry with red chilli paste, bamboo shoots and Thai herbs.",
    "customizations": [
      {
        "name": "Select meat",
        "options": [
          {
            "name": "Vegetarian / Tofu",
            "price_takeaway": 0,
            "priceAdjustment": 0
          },
          {
            "name": "Chicken",
            "price_takeaway": 2,
            "priceAdjustment": 2
          },
          {
            "name": "Beef",
            "price_takeaway": 3,
            "priceAdjustment": 3
          },
          {
            "name": "Prawn / Seafood",
            "price_takeaway": 4,
            "priceAdjustment": 5
          },
          {
            "name": "Crispy Chicken",
            "price_takeaway": 3,
            "priceAdjustment": 3
          },
          {
            "name": "Duck",
            "price_takeaway": 4,
            "priceAdjustment": 5
          }
        ],
        "multiple": false,
        "required": true
      },
      {
        "max": 2,
        "name": "Optional extras",
        "options": [
          {
            "name": "Extra Veg",
            "price_delivery": 4,
            "price_takeaway": 3,
            "priceAdjustment": 3
          },
          {
            "name": "Extra Chicken",
            "price_delivery": 6,
            "price_takeaway": 4,
            "priceAdjustment": 4
          },
          {
            "name": "Extra Beef",
            "price_delivery": 7,
            "price_takeaway": 5,
            "priceAdjustment": 5
          },
          {
            "name": "Extra Duck",
            "price_delivery": 9,
            "price_takeaway": 6,
            "priceAdjustment": 6
          },
          {
            "name": "Extra Prawn",
            "price_delivery": 9,
            "price_takeaway": 6,
            "priceAdjustment": 6
          },
          {
            "name": "Extra Prawn / Seafood",
            "price_delivery": 9,
            "price_takeaway": 7,
            "priceAdjustment": 7
          },
          {
            "name": "Extra Egg",
            "price_delivery": 5,
            "price_takeaway": 3.5,
            "priceAdjustment": 3.5
          }
        ],
        "multiple": true,
        "required": false
      }
    ]
  },
  {
    "title": "Pad Honey",
    "category": "Stir-fry",
    "description": "Stir-fried with honey sauce and seasonal vegetables.",
    "take": 19.9,
    "dine": 21.9,
    "customizations": [
      {
        "name": "Select meat",
        "options": [
          {
            "name": "Chicken",
            "price_takeaway": 0,
            "priceAdjustment": 0
          },
          {
            "name": "Beef",
            "price_takeaway": 1,
            "priceAdjustment": 1
          },
          {
            "name": "Duck",
            "price_takeaway": 2,
            "priceAdjustment": 3
          }
        ],
        "multiple": false,
        "required": true
      },
      {
        "max": 2,
        "name": "Optional extras",
        "options": [
          {
            "name": "Extra Chicken",
            "price_delivery": 6,
            "price_takeaway": 4,
            "priceAdjustment": 4
          },
          {
            "name": "Extra Beef",
            "price_delivery": 7,
            "price_takeaway": 5,
            "priceAdjustment": 5
          },
          {
            "name": "Extra Duck",
            "price_delivery": 9,
            "price_takeaway": 6,
            "priceAdjustment": 6
          },
          {
            "name": "Extra Egg",
            "price_delivery": 5,
            "price_takeaway": 3.5,
            "priceAdjustment": 3.5
          }
        ],
        "multiple": true,
        "required": false
      }
    ]
  },
  {
    "title": "Stir Fried Peanut Sauce",
    "category": "Stir-fry",
    "take": 19.9,
    "dine": 19.9,
    "description": "Stir-fry with peanut sauce and seasonal vegetables.",
    "customizations": [
      {
        "name": "Select meat",
        "options": [
          {
            "name": "Vegetarian / Tofu",
            "price_takeaway": 0,
            "priceAdjustment": 0
          },
          {
            "name": "Chicken",
            "price_takeaway": 2,
            "priceAdjustment": 2
          },
          {
            "name": "Beef",
            "price_takeaway": 3,
            "priceAdjustment": 3
          },
          {
            "name": "Prawn / Seafood",
            "price_takeaway": 4,
            "priceAdjustment": 5
          },
          {
            "name": "Crispy Chicken",
            "price_takeaway": 3,
            "priceAdjustment": 3
          },
          {
            "name": "Duck",
            "price_takeaway": 4,
            "priceAdjustment": 5
          }
        ],
        "multiple": false,
        "required": true
      },
      {
        "max": 2,
        "name": "Optional extras",
        "options": [
          {
            "name": "Extra Veg",
            "price_delivery": 4,
            "price_takeaway": 3,
            "priceAdjustment": 3
          },
          {
            "name": "Extra Chicken",
            "price_delivery": 6,
            "price_takeaway": 4,
            "priceAdjustment": 4
          },
          {
            "name": "Extra Beef",
            "price_delivery": 7,
            "price_takeaway": 5,
            "priceAdjustment": 5
          },
          {
            "name": "Extra Duck",
            "price_delivery": 9,
            "price_takeaway": 6,
            "priceAdjustment": 6
          },
          {
            "name": "Extra Prawn",
            "price_delivery": 9,
            "price_takeaway": 6,
            "priceAdjustment": 6
          },
          {
            "name": "Extra Prawn / Seafood",
            "price_delivery": 9,
            "price_takeaway": 7,
            "priceAdjustment": 7
          },
          {
            "name": "Extra Egg",
            "price_delivery": 5,
            "price_takeaway": 3.5,
            "priceAdjustment": 3.5
          }
        ],
        "multiple": true,
        "required": false
      }
    ]
  },
  {
    "title": "Stir Fried Sweet & Sour",
    "category": "Stir-fry",
    "description": "Seasonal vegetables in a sweet and sour chili tomato sauce.",
    "take": 17.9,
    "dine": 19.9,
    "customizations": [
      {
        "name": "Select meat",
        "options": [
          {
            "name": "Vegetarian / Tofu",
            "price_takeaway": 0,
            "priceAdjustment": 0
          },
          {
            "name": "Chicken",
            "price_takeaway": 2,
            "priceAdjustment": 2
          },
          {
            "name": "Beef",
            "price_takeaway": 3,
            "priceAdjustment": 3
          },
          {
            "name": "Prawn / Seafood",
            "price_takeaway": 4,
            "priceAdjustment": 5
          },
          {
            "name": "Crispy Chicken",
            "price_takeaway": 3,
            "priceAdjustment": 3
          },
          {
            "name": "Duck",
            "price_takeaway": 4,
            "priceAdjustment": 5
          }
        ],
        "multiple": false,
        "required": true
      },
      {
        "max": 2,
        "name": "Optional extras",
        "options": [
          {
            "name": "Extra Veg",
            "price_delivery": 4,
            "price_takeaway": 3,
            "priceAdjustment": 3
          },
          {
            "name": "Extra Chicken",
            "price_delivery": 6,
            "price_takeaway": 4,
            "priceAdjustment": 4
          },
          {
            "name": "Extra Beef",
            "price_delivery": 7,
            "price_takeaway": 5,
            "priceAdjustment": 5
          },
          {
            "name": "Extra Duck",
            "price_delivery": 9,
            "price_takeaway": 6,
            "priceAdjustment": 6
          },
          {
            "name": "Extra Prawn",
            "price_delivery": 9,
            "price_takeaway": 6,
            "priceAdjustment": 6
          },
          {
            "name": "Extra Prawn / Seafood",
            "price_delivery": 9,
            "price_takeaway": 7,
            "priceAdjustment": 7
          },
          {
            "name": "Extra Egg",
            "price_delivery": 5,
            "price_takeaway": 3.5,
            "priceAdjustment": 3.5
          }
        ],
        "multiple": true,
        "required": false
      }
    ]
  },
  {
    "title": "Stir Fried Lemongrass",
    "category": "Stir-fry",
    "take": 19.9,
    "dine": 19.9,
    "description": "Stir-fry with lemongrass, chilli and seasonal vegetables.",
    "customizations": [
      {
        "name": "Select meat",
        "options": [
          {
            "name": "Vegetarian / Tofu",
            "price_takeaway": 0,
            "priceAdjustment": 0
          },
          {
            "name": "Chicken",
            "price_takeaway": 2,
            "priceAdjustment": 2
          },
          {
            "name": "Beef",
            "price_takeaway": 3,
            "priceAdjustment": 3
          },
          {
            "name": "Prawn / Seafood",
            "price_takeaway": 4,
            "priceAdjustment": 5
          },
          {
            "name": "Crispy Chicken",
            "price_takeaway": 3,
            "priceAdjustment": 3
          },
          {
            "name": "Duck",
            "price_takeaway": 4,
            "priceAdjustment": 5
          }
        ],
        "multiple": false,
        "required": true
      },
      {
        "max": 2,
        "name": "Optional extras",
        "options": [
          {
            "name": "Extra Veg",
            "price_delivery": 4,
            "price_takeaway": 3,
            "priceAdjustment": 3
          },
          {
            "name": "Extra Chicken",
            "price_delivery": 6,
            "price_takeaway": 4,
            "priceAdjustment": 4
          },
          {
            "name": "Extra Beef",
            "price_delivery": 7,
            "price_takeaway": 5,
            "priceAdjustment": 5
          },
          {
            "name": "Extra Duck",
            "price_delivery": 9,
            "price_takeaway": 6,
            "priceAdjustment": 6
          },
          {
            "name": "Extra Prawn",
            "price_delivery": 9,
            "price_takeaway": 6,
            "priceAdjustment": 6
          },
          {
            "name": "Extra Prawn / Seafood",
            "price_delivery": 9,
            "price_takeaway": 7,
            "priceAdjustment": 7
          },
          {
            "name": "Extra Egg",
            "price_delivery": 5,
            "price_takeaway": 3.5,
            "priceAdjustment": 3.5
          }
        ],
        "multiple": true,
        "required": false
      }
    ]
  },
  {
    "title": "BBQ Squid",
    "category": "Seafood",
    "description": "Grilled squid with chili lime dipping sauce.",
    "take": 19.9,
    "dine": 22.9,
    "customizations": []
  },
  {
    "title": "Pad Cha Seafood",
    "category": "Seafood",
    "take": 25.9,
    "dine": 25.9,
    "description": "Spicy mixed seafood stir-fry with peppercorns and Thai basil.",
    "customizations": []
  },
  {
    "title": "Mixed Steamed Seafood",
    "category": "Seafood",
    "take": 25.9,
    "dine": 25.9,
    "description": "Steamed mixed seafood with house seafood sauce.",
    "customizations": []
  },
  {
    "title": "Prawn Dry Curry",
    "category": "Seafood",
    "take": 25.9,
    "dine": 25.9,
    "description": "Prawns and vegetables in a thick curry sauce.",
    "customizations": []
  },
  {
    "title": "Salt & Pepper Prawn",
    "category": "Starters",
    "take": 22.9,
    "dine": 22.9,
    "description": "Fried prawns with salt and pepper.",
    "customizations": []
  },
  {
    "title": "HSP (35pcs)",
    "category": "Starters",
    "description": "Family snack pack with a selection of entree favourites.",
    "take": 60,
    "dine": 60,
    "customizations": []
  },
  {
    "title": "Salt & Pepper Tofu",
    "category": "Starters",
    "take": 17.9,
    "dine": 17.9,
    "description": "Lightly fried tofu with salt and pepper.",
    "customizations": []
  },
  {
    "title": "Pla Choo Chee",
    "category": "Fish",
    "description": "Crispy fish with red curry and coconut cream.",
    "take": 32.9,
    "dine": 34.9,
    "customizations": [
      {
        "name": "Option",
        "options": [
          {
            "name": "Fish Fillet",
            "priceAdjustment": 0
          },
          {
            "name": "Whole Fish",
            "priceAdjustment": 0
          }
        ],
        "multiple": false,
        "required": true
      }
    ]
  },
  {
    "title": "Pla Lord Khing (Ginger Fish)",
    "category": "Fish",
    "description": "Fish with ginger and garlic.",
    "take": 21.9,
    "dine": 24.9,
    "customizations": [
      {
        "name": "Option",
        "options": [
          {
            "name": "Fish Fillet",
            "price_takeaway": 0,
            "priceAdjustment": 0
          },
          {
            "name": "Whole Fish",
            "price_takeaway": 11,
            "priceAdjustment": 10
          }
        ],
        "multiple": false,
        "required": true
      }
    ]
  },
  {
    "title": "Red Duck Curry",
    "category": "Curries",
    "description": "Roast duck in red curry with onion, pineapple and tomato.",
    "take": 21.9,
    "dine": 24.9,
    "customizations": []
  },
  {
    "title": "Garlic Fried Rice",
    "category": "Rice",
    "description": "Fried rice with garlic and vegetables.",
    "take": 17.9,
    "dine": 21.9,
    "customizations": [
      {
        "name": "Select meat",
        "options": [
          {
            "name": "Vegetarian / Tofu",
            "price_takeaway": 0,
            "priceAdjustment": 0
          },
          {
            "name": "Chicken",
            "price_takeaway": 2,
            "priceAdjustment": 2
          },
          {
            "name": "Beef",
            "price_takeaway": 3,
            "priceAdjustment": 3
          },
          {
            "name": "Prawn / Seafood",
            "price_takeaway": 4,
            "priceAdjustment": 5
          },
          {
            "name": "Duck",
            "price_takeaway": 4,
            "priceAdjustment": 5
          }
        ],
        "multiple": false,
        "required": true
      },
      {
        "max": 2,
        "name": "Optional extras",
        "options": [
          {
            "name": "Extra Veg",
            "price_delivery": 4,
            "price_takeaway": 3,
            "priceAdjustment": 3
          },
          {
            "name": "Extra Chicken",
            "price_delivery": 6,
            "price_takeaway": 4,
            "priceAdjustment": 4
          },
          {
            "name": "Extra Beef",
            "price_delivery": 7,
            "price_takeaway": 5,
            "priceAdjustment": 5
          },
          {
            "name": "Extra Duck",
            "price_delivery": 9,
            "price_takeaway": 6,
            "priceAdjustment": 6
          },
          {
            "name": "Extra Prawn",
            "price_delivery": 9,
            "price_takeaway": 6,
            "priceAdjustment": 6
          },
          {
            "name": "Extra Prawn / Seafood",
            "price_delivery": 9,
            "price_takeaway": 7,
            "priceAdjustment": 7
          },
          {
            "name": "Extra Egg",
            "price_delivery": 5,
            "price_takeaway": 3.5,
            "priceAdjustment": 3.5
          }
        ],
        "multiple": true,
        "required": false
      }
    ]
  },
  {
    "title": "Steamed Noodle",
    "category": "Soup",
    "description": "A side of steamed noodles to enjoy with your soup.",
    "take": 6,
    "dine": 8,
    "customizations": []
  }
]
$catalog$::jsonb) as x(title text, category text, description text, take numeric, dine numeric, customizations jsonb)
    loop
        proposed_price := jsonb_build_object('takeaway', item.take, 'dineIn', item.dine, 'delivery', item.take);
        proposed_groups := nullif(item.customizations, '[]'::jsonb);
        if item.take <= 0 or item.dine <= 0 or item.category ~* '^lunch' then
            raise exception 'Invalid catalog row: %', item.title;
        end if;

        select * into hit from public.menus where lower(btrim(title)) = lower(btrim(item.title));
        if found then
            if hit.title in ('Thai Milk Tea', 'Lychee Soda') and hit.category = 'Drinks'
               and hit.prices is null and hit.variants is null
               and hit.description ilike '%Lunch Combo%' then
                update public.menus set prices = proposed_price, description = item.description
                where id = hit.id;
            elsif hit.category is distinct from item.category or hit.prices is distinct from proposed_price
               or hit.customizations is distinct from proposed_groups
               or hit.available is not true then
                raise exception 'Existing menu item requires review: %', item.title;
            end if;
        else
            added_sort := added_sort + 1;
            insert into public.menus(title, category, prices, heat, description, customizations,
                available, featured, gallery, is_lunch_special, sort_order)
            values(item.title, item.category, proposed_price, 'Mild', item.description, proposed_groups,
                true, false, false, false, added_sort);
        end if;
    end loop;
end
$vt_menu$;
