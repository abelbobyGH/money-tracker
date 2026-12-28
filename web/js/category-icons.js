// Every picture a category can have, in the groups the icon picker shows them in. Each one has a
// name in records, a name people see, the words that pick it by themselves, and its drawing.
// One with no drawing here uses the drawing of the same name in icons.js.
// Names in records must never change or be removed, because saved categories use them.

export const ICON_GROUPS = [
  ['Food', [
    ['food', 'Bowl', 'food foods eating meal meals lunch dinner breakfast biryani curry noodles soup mess canteen tiffin'],
    ['plate', 'Fork and knife', 'restaurant restaurants dining hotel eatery swiggy zomato takeaway', '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-2.500 1.500-3.500 4.500-3.500 8.500H17"/>'],
    ['cup', 'Cup', 'chai tea coffee cafe kaapi'],
    ['juice', 'Glass', 'juice drink drinks shake smoothie soda', '<path d="M6 8h12l-1.500 13h-9zM12 8l1.500-5H16M6.600 13h10.800"/>'],
    ['pizza', 'Pizza', 'pizza pizzas', '<path d="M4 6.500c5-2.700 11-2.700 16 0L12 21zM5.700 9.600c4-1.900 8.600-1.900 12.600 0M10 13.200h.01M13.300 14.500h.01"/>'],
    ['burger', 'Burger', 'burger burgers sandwich fastfood junk', '<path d="M4 10c0-3.500 3.500-5.500 8-5.500s8 2 8 5.500zM3.500 13.500h17M4.500 17h15v.5a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z"/>'],
    ['chicken', 'Chicken', 'chicken meat beef mutton kebab barbecue', '<path d="M14.500 3.500a6 6 0 0 1 6 6c0 4-3.500 6-7.800 6l-4.200-4.200c0-4.300 2-7.800 6-7.800zM10.300 13.700l-3.600 3.600M6.700 17.300a1.900 1.900 0 1 0-2 2 1.900 1.900 0 1 0 2-2z"/>'],
    ['cookie', 'Biscuit', 'snack snacks biscuit biscuits cookie cookies chips munchies', '<circle cx="12" cy="12" r="8.500"/><path d="M9 9h.01M14.500 8.500h.01M12.500 12.700h.01M8.500 14.500h.01M15.500 15.200h.01" stroke-width="2.250"/>'],
    ['icecream', 'Ice cream', 'ice icecream dessert desserts kulfi', '<path d="M7 11l5 10 5-10M5.500 11h13M7 11a5 5 0 1 1 10 0"/>'],
    ['cake', 'Cake', 'cake cakes bakery birthday birthdays', '<path d="M4 20h16v-6.500a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2zM4 15.700c1.300 1.300 2.700 1.300 4 0 1.300 1.300 2.700 1.300 4 0 1.300 1.300 2.700 1.300 4 0 1.300 1.300 2.700 1.300 4 0M12 11.500V8M12 5V4"/>'],
    ['sweet', 'Sweet', 'sweet sweets candy chocolate chocolates mithai', '<circle cx="12" cy="12" r="4"/><path d="M15.500 10L20.500 7v10l-5-3M8.500 10L3.500 7v10l5-3"/>'],
    ['mug', 'Mug', 'beer bar pub alcohol wine toddy', '<path d="M5 9h11v11a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zM16 11.500h1.500A2.500 2.500 0 0 1 20 14v1.500a2.500 2.500 0 0 1-2.500 2.500H16M5 9a2.700 2.700 0 0 1 1.700-4.800c1.700-1.600 4.400-1.600 5.900 0A2.700 2.700 0 0 1 16 9M9 13v4M12 13v4"/>'],
  ]],
  ['Groceries', [
    ['basket', 'Basket', 'grocery groceries supermarket provisions kirana lulu'],
    ['cart', 'Trolley', 'cart trolley household supplies', '<path d="M3 4h2.500L8 15h10l2-8H6.200"/><circle cx="9" cy="19" r="1.500"/><circle cx="17" cy="19" r="1.500"/>'],
    ['carrot', 'Carrot', 'vegetable vegetables veg veggies', '<path d="M3.500 20.500c1-5.500 3-9.500 6.800-11.300 2.800-1.200 5.700 1.700 4.500 4.500-1.800 3.800-5.800 5.800-11.300 6.800zM14 10l1-6.500M14 10l6.500-1M14 10l5.500-5.500M7.500 13.500l2 2"/>'],
    ['apple', 'Apple', 'fruit fruits apple', '<path d="M12 8c-1.500-1-3-1.300-4.300-.8C5.500 8 4.500 10.200 4.800 13c.4 3.800 2.700 7.500 5 7.500.9 0 1.400-.5 2.200-.5s1.300.5 2.200.5c2.300 0 4.600-3.700 5-7.500.3-2.800-.7-5-2.900-5.800C15 6.700 13.500 7 12 8zM12 8c0-2 .8-3.700 2.500-4.500"/>'],
    ['milk', 'Milk', 'milk dairy curd', '<path d="M7 9l2-3.500h6L17 9v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1zM7 9h10M9 5.500V3h6v2.500M7 13.500h10"/>'],
    ['egg', 'Egg', 'egg eggs', '<path d="M12 3.500c3.300 0 6.200 5.300 6.200 9.700a6.200 6.200 0 0 1-12.400 0C5.800 8.800 8.700 3.500 12 3.500zM9 13.500a3 3 0 0 0 2.500 2.800"/>'],
    ['bread', 'Bread', 'bread', '<path d="M6 11.500A3.400 3.400 0 0 1 7.500 5h9A3.400 3.400 0 0 1 18 11.500V18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1zM10 9v3M14 9v3"/>'],
    ['fish', 'Fish', 'fish seafood prawns meen', '<path d="M3 12c3-4.500 6.500-6 10-5.500 2 .3 3.500 1.500 5 3.500l3-2.500v9L18 14c-1.500 2-3 3.200-5 3.500C9.500 18 6 16.500 3 12zM7.500 11h.01M12 9.500c1 1.700 1 3.300 0 5"/>'],
    ['sack', 'Sack', 'rice atta flour grains', '<path d="M8.500 7.500C5.500 10 4 13 4.500 17a4 4 0 0 0 4 3.500h7a4 4 0 0 0 4-3.500c.5-4-1-7-4-9.500zM8.500 7.500L7 3.500h10l-1.500 4zM9.500 14.500h5"/>'],
  ]],
  ['Getting around', [
    ['bus', 'Bus', 'bus buses transport ksrtc commute'],
    ['auto', 'Auto', 'auto autos rickshaw', '<path d="M5 17H3V9.500A4.500 4.500 0 0 1 7.500 5H13c3 0 4.500 2.500 5.500 6 1.700.4 2.500 1.500 2.500 3v3h-2M15 17H9M3 11h15.500M12 5v6"/><circle cx="7" cy="17.500" r="2"/><circle cx="17" cy="17.500" r="2"/>'],
    ['car', 'Car', 'car cars taxi cab uber ola vehicle', '<path d="M3 16v-3.500L5 11l2-5h10l2 5 2 1.500V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM5 11h14M6 17v2.500M18 17v2.500M7 14h.01M17 14h.01"/>'],
    ['scooter', 'Scooter', 'scooter bike motorbike motorcycle bullet activa rapido', '<circle cx="6" cy="17.500" r="2.500"/><circle cx="18.500" cy="17.500" r="2.500"/><path d="M13.500 5h2.500l2.500 10M8.500 17.500H13c.5-2.500 2-4.300 4.200-5.500M3 13.500C3.500 12 4.700 11 6.500 11h4l1.500 6.500M4.500 8.500h6"/>'],
    ['cycle', 'Cycle', 'cycle bicycle cycling', '<circle cx="6" cy="16" r="3.500"/><circle cx="18" cy="16" r="3.500"/><path d="M6 16l3.500-6.500h6L18 16M9 7l3 9H6M12 16l3.500-6.500L14.500 6H17M7.500 7h3"/>'],
    ['train', 'Train', 'train trains metro railway irctc', '<path d="M8 3.500h8a3 3 0 0 1 3 3V15a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6.500a3 3 0 0 1 3-3zM5 11h14M12 3.500V11M8.500 14h.01M15.500 14h.01M8.500 17L6 20.500M15.500 17l2.500 3.500"/>'],
    ['boat', 'Boat', 'boat boats ferry jetty', '<path d="M3 15.500h18l-2.500 5h-13zM12 15.500v-12M12 4l6.500 8.500H12M12 7l-5 5.500h5"/>'],
    ['fuel', 'Fuel pump', 'fuel petrol diesel cng'],
    ['parking', 'Parking', 'parking', '<path d="M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM10 16.500v-9h3a2.750 2.750 0 0 1 0 5.500h-3"/>'],
    ['road', 'Road', 'toll tolls fastag road', '<path d="M8.500 4L4 20M15.500 4L20 20M12 4v2.500M12 10.500v3M12 17.500V20"/>'],
    ['wheel', 'Wheel', 'tyre tyres tire puncture servicing service', '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="3"/><path d="M12 3.500V9M12 15v5.500M3.500 12H9M15 12h5.500"/>'],
  ]],
  ['Travel', [
    ['plane', 'Paper plane', 'flight flights plane travel trip trips'],
    ['suitcase', 'Suitcase', 'suitcase luggage vacation holiday holidays', '<path d="M6 8h12a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM9.500 8V3.500h5V8M9.500 12v4.500M14.500 12v4.500M8 20v1.500M16 20v1.500"/>'],
    ['bed', 'Bed', 'room rooms stay lodge resort homestay airbnb bed hostel', '<path d="M3 19V6M3 16h18v3M21 16v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="12.500" r="1.800"/>'],
    ['pin', 'Map pin', 'place places sightseeing tour', '<path d="M12 21c-4-4.500-6.500-7.800-6.500-11.200a6.500 6.500 0 0 1 13 0C18.500 13.200 16 16.500 12 21z"/><circle cx="12" cy="10" r="2.500"/>'],
    ['mountain', 'Mountain', 'mountain hill hills trek trekking hike hiking', '<path d="M2.500 19L9 7l4.200 7.300L15.500 11l6 8zM6.800 11l2.200 1.700 2.200-1.900"/>'],
    ['palm', 'Palm tree', 'palm coconut beach', '<path d="M12.500 9c1.500 4 1.500 8 0 12M12.500 9C10 6 7 6 4.500 8.500M12.500 9c-3.500-.5-6 1.500-6.500 5M12.500 9c0-3.500 3-5.500 6.500-4.500M12.500 9c3-1.500 6.500 0 7 3.500M9 21h7"/>'],
    ['tent', 'Tent', 'tent camp camping', '<path d="M12 5.500L3 20h18zM12 5.500l-1.500-2.500M12 5.500L13.500 3M12 13l-4 7M12 13l4 7"/>'],
    ['compass', 'Compass', 'compass adventure outing outings', '<circle cx="12" cy="12" r="8.500"/><path d="M15.700 8.300l-2.200 5.200-5.200 2.200 2.200-5.200z"/>'],
    ['camera', 'Camera', 'camera photo photos photography'],
  ]],
  ['Home and bills', [
    ['house', 'House', 'house home rent flat apartment pg'],
    ['bolt', 'Electricity', 'electricity electric current power kseb bill bills utilities'],
    ['drop', 'Water', 'water', '<path d="M12 3.500c3.500 4 6 7.300 6 10.500a6 6 0 0 1-12 0c0-3.200 2.500-6.500 6-10.500zM9 14.500a3 3 0 0 0 2.500 2.800"/>'],
    ['cylinder', 'Gas cylinder', 'gas lpg cylinder', '<path d="M7 11a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v8a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2zM12 8V6M9 6V3h6v3zM7 14.500h10"/>'],
    ['wifi', 'Wi-Fi', 'wifi internet broadband', '<path d="M3 9.500c5-4.700 13-4.700 18 0M6 13c3.400-3 8.600-3 12 0M9 16.300c1.800-1.500 4.200-1.500 6 0M12 19.500h.01"/>'],
    ['phone', 'Phone', 'phone mobile recharge recharges jio airtel vi bsnl'],
    ['tv', 'TV', 'tv television cable dth', '<path d="M4 6h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM8 20.500h8"/>'],
    ['bulb', 'Bulb', 'bulb light lights lighting', '<path d="M9 17.500h6M10 20.500h4M9 17.500c0-2.300-3-3.700-3-7.500a6 6 0 0 1 12 0c0 3.800-3 5.200-3 7.500"/>'],
    ['sofa', 'Sofa', 'furniture sofa decor', '<path d="M6 11V7.500A2.500 2.500 0 0 1 8.500 5h7A2.500 2.500 0 0 1 18 7.500V11M3 12.500a2 2 0 0 1 4 0V14h10v-1.500a2 2 0 0 1 4 0V17a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM6 18v2M18 18v2"/>'],
    ['fridge', 'Fridge', 'fridge appliance appliances kitchen', '<path d="M7 3h10a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM6 10h12M9 6v1.500M9 13v3"/>'],
    ['washer', 'Washing machine', 'laundry washing ironing dhobi', '<path d="M6 3.500h12a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1zM8 6.500h.01M11 6.500h.01"/><circle cx="12" cy="13.500" r="4"/>'],
    ['broom', 'Broom', 'cleaning maid cleaner broom', '<path d="M20.500 3.500L12 12M9 10.500l4.500 4.500c-.5 3-3 5-6 5.500L3.500 16.500c.5-3 2.500-5.500 5.500-6zM6 14.500l3.500 3.500"/>'],
    ['wrench', 'Spanner', 'repair repairs maintenance fix plumber plumbing', '<path d="M20 8a4.800 4.800 0 0 1-6.300 5.400l-6.200 6.200a2.200 2.200 0 0 1-3.100-3.100l6.200-6.200A4.800 4.800 0 0 1 16 4l-2.800 2.800.5 3.500 3.500.5z"/>'],
    ['plant', 'Plant', 'plant plants garden gardening', '<path d="M7 14.500h10L15.500 21h-7zM12 14.500V9M12 10.500C8.500 10.500 6.500 8.500 6.500 5 10 5 12 7 12 10.500zM12 8.500c0-3 1.800-5 5.500-5 0 3.300-1.800 5.300-5.500 5.300"/>'],
    ['key', 'Key', 'key keys deposit', '<circle cx="8" cy="16" r="4"/><path d="M11 13L20 4M16.500 7.500L19 10M13.700 10.300l1.800 1.800"/>'],
  ]],
  ['Shopping', [
    ['bag', 'Shopping bag', 'shopping shop shops mall'],
    ['shirt', 'Shirt', 'clothes clothing shirt shirts fashion tailor', '<path d="M9 4L3.500 7l1.500 4.500 2.500-.8V20h9v-9.300l2.500.8L20.500 7 15 4a3 3 0 0 1-6 0z"/>'],
    ['dress', 'Dress', 'dress dresses saree sarees churidar', '<path d="M9 3v3.500L8 10.500l-3 10h14l-3-10-1-4V3M9 6.500c2 1.300 4 1.300 6 0M8 10.500h8"/>'],
    ['shoe', 'Shoe', 'shoe shoes footwear sandals chappal sneakers', '<path d="M3 18V8c1.500 1.200 3.200 1.200 5 0l3.500 4c2 1.700 4.500 2 7 2.500 1.800.4 2.500 1.500 2.500 3.500zM3 15h8.500M9.500 9.800L8 11.200M11.500 12L10 13.300"/>'],
    ['gem', 'Gem', 'jewelry jewellery gold ornaments', '<path d="M7 5h10l4 5-9 10.500L3 10zM3 10h18M9 10l3 10.500L15 10M9 10l3-5 3 5"/>'],
    ['watch', 'Watch', 'watch watches accessories', '<circle cx="12" cy="12" r="5"/><path d="M9 7.500L9.500 3h5l.5 4.500M9 16.500l.5 4.500h5l.5-4.500M12 9.800V12l1.500 1"/>'],
    ['glasses', 'Glasses', 'glasses spectacles specs sunglasses optical', '<circle cx="7" cy="14.500" r="3.500"/><circle cx="17" cy="14.500" r="3.500"/><path d="M10.500 14c1-.7 2-.7 3 0M3.500 14L5.500 6.500M20.500 14l-2-7.500"/>'],
    ['laptop', 'Laptop', 'laptop computer electronics gadget gadgets tech software', '<path d="M6 5h12a1 1 0 0 1 1 1v9H5V6a1 1 0 0 1 1-1zM2.500 18.500h19"/>'],
    ['headphones', 'Headphones', 'headphones earphones earbuds', '<path d="M4 17v-4a8 8 0 0 1 16 0v4M4 14.500h3V20H5.500A1.500 1.500 0 0 1 4 18.500zM20 14.500h-3V20h1.500a1.500 1.500 0 0 0 1.500-1.500z"/>'],
    ['box', 'Parcel', 'parcel online amazon flipkart courier delivery', '<path d="M12 3.500l8 4.200v8.600l-8 4.200-8-4.200V7.700zM4 7.700l8 4.300 8-4.300M12 12v8.500M8 5.600l8 4.300"/>'],
    ['tag', 'Price tag', 'sale offers selling'],
  ]],
  ['Health and care', [
    ['heart', 'Heart', 'health healthcare wellness love'],
    ['pill', 'Medicine', 'medicine medicines pharmacy tablets vitamins', '<path d="M5.700 12.300l6.600-6.600a4.240 4.240 0 0 1 6 6l-6.600 6.600a4.240 4.240 0 0 1-6-6zM9 9l6 6"/>'],
    ['stethoscope', 'Doctor', 'doctor doctors checkup clinic consultation', '<path d="M6 4H4.500v5a4.500 4.500 0 0 0 9 0V4H12M9 13.500V16a4.750 4.750 0 0 0 9.500 0v-1.500"/><circle cx="18.500" cy="12.500" r="2"/>'],
    ['medkit', 'First aid', 'hospital medical surgery lab tests', '<path d="M4 8h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM9 8V4.500h6V8M12 11v6M9 14h6"/>'],
    ['tooth', 'Tooth', 'dentist dental tooth teeth braces', '<path d="M12 6c-1.500-1.300-3-2-4.500-2C5 4 4 6 4 8.500c0 3 1.500 4 2 7 .3 2.500 1 5 2.500 5 2 0 1.500-5.500 3.500-5.500s1.500 5.500 3.500 5.500c1.500 0 2.200-2.500 2.500-5 .5-3 2-4 2-7C20 6 19 4 16.500 4c-1.500 0-3 .7-4.500 2z"/>'],
    ['gym', 'Dumbbell', 'gym fitness workout exercise yoga', '<path d="M7 6.500v11M17 6.500v11M3.800 9.500v5M20.200 9.500v5M7 12h10"/>'],
    ['run', 'Runner', 'running run marathon', '<circle cx="15" cy="4.500" r="1.800"/><path d="M6 10.500L9.500 7.500l4 1-2.500 5 3.500 2.500L13 21M10.300 15L9 17.500 4.500 18M13.500 8.500l2.200 3.200 3.800-.2"/>'],
    ['scissors', 'Scissors', 'haircut hair salon barber parlour parlor grooming', '<circle cx="6.500" cy="6.500" r="2.500"/><circle cx="6.500" cy="17.500" r="2.500"/><path d="M8.500 8L20.500 17.500M8.500 16l12-9.500"/>'],
    ['lipstick', 'Lipstick', 'makeup cosmetics beauty lipstick', '<path d="M8 13h8v7.500H8zM9.500 13V9h5v4M9.500 9V5.500l5-2V9"/>'],
    ['soap', 'Pump bottle', 'soap skincare toiletries shampoo personal', '<path d="M7 11.500a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2V20a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1zM12 9.500V4M8 6V4h6.500M10 15h4"/>'],
  ]],
  ['Study', [
    ['book', 'Book', 'book books education reading library novel novels'],
    ['cap', 'Graduation cap', 'college university degree course courses class classes tuition fee fees', '<path d="M12 5L2.500 9.500 12 14l9.500-4.500zM6.500 11.500V16c3 2.300 8 2.300 11 0v-4.500M21.500 9.500V15"/>'],
    ['backpack', 'School bag', 'school', '<path d="M6 11a6 6 0 0 1 12 0v9a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1zM9.500 5.500V3h5v2.500M9 21v-6.500h6V21M9.500 10h5"/>'],
    ['pencil', 'Pencil', 'stationery pen pens pencil notebook notebooks'],
    ['page', 'Paper', 'exam exams documents paper papers application', '<path d="M6 3.500h8l4 4v13H6zM14 3.500v4h4M9 12h6M9 16h6"/>'],
    ['printer', 'Printer', 'print prints printing printout printouts xerox photocopy', '<path d="M7 9V3.500h10V9M7 17H4.500a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h15a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H17M7 14h10v6.500H7z"/>'],
    ['calculator', 'Calculator', 'maths calculator accounting', '<path d="M7 3.500h10a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1zM9 7.500h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/>'],
    ['flask', 'Flask', 'science chemistry project projects', '<path d="M10 3.500v6L4.500 19a1 1 0 0 0 .9 1.500h13.200a1 1 0 0 0 .9-1.500L14 9.500v-6M8.500 3.500h7M7.300 15h9.400"/>'],
    ['globe', 'Globe', 'language languages abroad visa passport', '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c4.700 5 4.700 12 0 17M12 3.500c-4.700 5-4.700 12 0 17"/>'],
  ]],
  ['Fun', [
    ['ticket', 'Ticket', 'fun entertainment show shows event events ticket tickets concert concerts'],
    ['film', 'Film', 'movie movies cinema film films', '<path d="M4 10.500h16V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 10.500l-.7-3.700 15.400-3 .7 3.700zM8.700 9.500L7 6.100M13.700 8.500L12 5.100"/>'],
    ['play', 'Video', 'subscription subscriptions netflix youtube prime hotstar ott streaming', '<path d="M4 5.500h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM10 9v6l5-3z"/>'],
    ['game', 'Game controller', 'game games gaming playstation steam', '<path d="M8 7h8a5 5 0 0 1 5 5.500c-.2 3.300-1 5.500-2.800 5.500-1.700 0-2-2.500-3.700-2.500h-5C7.800 15.500 7.500 18 5.800 18 4 18 3.200 15.800 3 12.500A5 5 0 0 1 8 7zM8.500 9.800v3M7 11.300h3M15 12.500h.01M17 10.500h.01"/>'],
    ['music', 'Music', 'music spotify song songs instrument guitar', '<circle cx="7" cy="17.500" r="2.500"/><circle cx="17" cy="15.500" r="2.500"/><path d="M9.500 17.500v-11l10-2v11"/>'],
    ['mic', 'Microphone', 'karaoke podcast singing', '<path d="M12 3.500a3 3 0 0 1 3 3V11a3 3 0 0 1-6 0V6.500a3 3 0 0 1 3-3zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500v3M9 20.500h6"/>'],
    ['football', 'Football', 'football sport sports turf', '<circle cx="12" cy="12" r="8.500"/><path d="M12 8.500l3.500 2.500-1.300 4H9.800l-1.300-4zM12 8.500v-5M15.500 11l4.700-1.700M14.200 15l2.800 4M9.800 15L7 19M8.500 11L3.800 9.300"/>'],
    ['cricket', 'Cricket bat', 'cricket', '<path d="M20.500 3.500l-5 5M13.500 7l3.500 3.500-8.500 8.500A2.470 2.470 0 0 1 5 15.500z"/><circle cx="18" cy="18" r="2"/>'],
    ['trophy', 'Trophy', 'prize prizes contest competition winnings award', '<path d="M7.500 4h9v5.500a4.500 4.500 0 0 1-9 0zM7.500 5.500H4c0 3.500 1.500 5 3.800 5.300M16.500 5.500H20c0 3.500-1.500 5-3.800 5.300M12 14v3.500M8.500 20.500c0-2 1.500-3 3.500-3s3.500 1 3.500 3z"/>'],
    ['dice', 'Dice', 'dice boardgames ludo', '<path d="M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M8.500 8.500h.01M15.500 8.500h.01M12 12h.01M8.500 15.500h.01M15.500 15.500h.01" stroke-width="2.250"/>'],
    ['palette', 'Paint', 'art arts craft crafts painting hobby hobbies'],
    ['balloon', 'Balloon', 'party parties celebration celebrations', '<path d="M12 3a6 6 0 0 1 6 6c0 3.700-3 7-6 7s-6-3.300-6-7a6 6 0 0 1 6-6zM10.500 16h3M12 16c0 2.500 2 2.500 0 5"/>'],
  ]],
  ['Family and friends', [
    ['people', 'People', 'friend friends family parents'],
    ['person', 'Person', 'amma achan mom dad brother sister wife husband', '<circle cx="12" cy="8" r="3.750"/><path d="M4.500 20a7.500 7.500 0 0 1 15 0"/>'],
    ['baby', 'Pram', 'baby kid kids child children daycare diapers', '<path d="M3.500 4.500H6L8.500 12M12 4v8M8.500 12H20a8 8 0 0 0-8-8M8.500 12c0 2.700 1.200 4 3.500 4h4.500c2.200 0 3.500-1.300 3.500-4"/><circle cx="11" cy="19.300" r="1.500"/><circle cx="17.500" cy="19.300" r="1.500"/>'],
    ['blocks', 'Toy blocks', 'toy toys', '<path d="M4 12.500h8V20H4zM12 12.500h8V20h-8zM8 5h8v7.500H8z"/>'],
    ['paw', 'Paw', 'pet pets dog dogs cat cats vet puppy kitten', '<path d="M12 11.500c2.500 0 5 3 5 5.500 0 1.700-1.200 2.500-2.500 2.500-1 0-1.700-.5-2.500-.5s-1.500.5-2.500.5C8.200 19.500 7 18.700 7 17c0-2.500 2.500-5.500 5-5.500z"/><circle cx="5" cy="11.500" r="1.600"/><circle cx="9" cy="6.500" r="1.800"/><circle cx="15" cy="6.500" r="1.800"/><circle cx="19" cy="11.500" r="1.600"/>'],
    ['gift', 'Gift', 'gift gifts present presents'],
    ['flower', 'Flower', 'flower flowers', '<path d="M12 13c-3.500 0-5-2-5-5V4.500l2.500 2L12 3.500l2.500 3 2.500-2V8c0 3-1.500 5-5 5zM12 13v8M12 19.500c-3 0-4.500-1.300-5-3.500M12 19.500c3 0 4.500-1.300 5-3.500"/>'],
    ['ring', 'Ring', 'wedding weddings marriage engagement anniversary', '<circle cx="12" cy="15" r="5.500"/><path d="M9.500 3.500h5L16 6l-4 3.500L8 6z"/>'],
    ['lamp', 'Lamp', 'festival festivals onam vishu diwali christmas eid pooja puja', '<path d="M3 13.500h18c-.5 4-4 6.500-9 6.500s-8.500-2.500-9-6.500zM12 13.500c-2.700-1.700-3-4.500 0-9.500 3 5 2.700 7.800 0 9.500z"/>'],
    ['worship', 'Place of worship', 'temple church mosque offering offerings vazhipadu', '<path d="M12 2.500V5M6 11l6-6 6 6zM4 15l2-4h12l2 4zM6 15v5.500h12V15M10 20.500v-2a2 2 0 0 1 4 0v2"/>'],
    ['giving', 'Giving hand', 'charity donation donations help zakat', '<path d="M3 15.500h3l3-1.500h4a1.500 1.500 0 0 1 0 3h-3M13.500 16l5-2a1.500 1.500 0 0 1 1 2.700L13 20.500H6.500L3 19.500M14 11s-4-2-4-4.700A2.150 2.150 0 0 1 14 5a2.150 2.150 0 0 1 4 1.300C18 9 14 11 14 11z"/>'],
  ]],
  ['Money', [
    ['wallet', 'Wallet', 'wallet allowance pocket money'],
    ['cash', 'Banknote', 'cash atm withdrawal bonus', '<path d="M3 7h18v10H3z"/><circle cx="12" cy="12" r="2.500"/><path d="M6 12h.01M18 12h.01"/>'],
    ['coins', 'Coins', 'coins coin tips tip change', '<ellipse cx="9" cy="6.500" rx="5.500" ry="2.500"/><path d="M3.500 6.500v9.500c0 1.200 1.500 2.100 3.500 2.400M3.500 11.300c0 1.200 1.500 2.100 3.500 2.400M14.500 6.500V8"/><ellipse cx="15" cy="12" rx="5.500" ry="2.500"/><path d="M9.500 12v6c0 1.400 2.500 2.500 5.500 2.500s5.500-1.100 5.500-2.500v-6"/>'],
    ['pot', 'Savings pot', 'savings saving kudukka chitty chit', '<path d="M10 7.500C10 5.800 9 5.300 9 4h6c0 1.300-1 1.800-1 3.500 3.700.8 6 3.200 6 6.500 0 4-3.500 6.500-8 6.500S4 18 4 14c0-3.300 2.300-5.700 6-6.500zM10 7.500h4M9.500 13h5"/>'],
    ['card', 'Card', 'card cards credit emi emis', '<path d="M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM3 10h18M6.500 14.500h4"/>'],
    ['bank', 'Bank', 'bank charges'],
    ['lend', 'Lending hand', 'loan loans lent lend borrow borrowed debt', '<path d="M3 15.500h3l3-1.500h4a1.500 1.500 0 0 1 0 3h-3M13.500 16l5-2a1.500 1.500 0 0 1 1 2.700L13 20.500H6.500L3 19.500"/><circle cx="14" cy="7.500" r="3.500"/>'],
    ['growth', 'Growth', 'investment investments investing stocks sip mutual dividend dividends shares', '<path d="M4 17l5-5.500 4 3L20 7M15 7h5v5"/>'],
    ['shield', 'Shield', 'insurance lic premium policy', '<path d="M12 3.500l7.500 2.800V12c0 4.200-3 7-7.500 8.500C7.500 19 4.500 16.200 4.500 12V6.300zM9 12l2.200 2.200L15 10"/>'],
    ['scales', 'Scales', 'tax taxes legal lawyer fine fines gst', '<path d="M12 4v16M8 20h8M5 7h14M5 7l-2.500 6.500a2.800 2.800 0 0 0 5 0zM19 7l-2.500 6.500a2.800 2.800 0 0 0 5 0z"/>'],
    ['receipt', 'Receipt', 'receipt receipts invoice'],
    ['percent', 'Percent', 'interest discount commission'],
    ['refund', 'Money back', 'refund refunds cashback return returns'],
  ]],
  ['Work', [
    ['work', 'Briefcase', 'work job salary wage wages stipend freelance freelancing'],
    ['office', 'Office', 'office business company internship', '<path d="M5 20.500v-16a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M15 9.500h3a1 1 0 0 1 1 1v10M3 20.500h18M8.500 7.500h3M8.500 11.500h3M8.500 15.500h3"/>'],
    ['store', 'Shop', 'store sales customers', '<path d="M4.500 4h15L21 9H3zM3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 12v8.500h14V12M10 20.500V15.500h4v5"/>'],
    ['badge', 'ID card', 'membership memberships club registration', '<path d="M6 7h12a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM10 7V3.500h4V7M8.500 17a3.500 3.500 0 0 1 7 0"/><circle cx="12" cy="11.500" r="1.800"/>'],
    ['truck', 'Lorry', 'moving movers lorry truck shipping', '<path d="M5.500 17H3V6h11v11H9.500M14 10h4l3 3.500V17h-1.500M15.500 17H14"/><circle cx="7.500" cy="17.500" r="2"/><circle cx="17.500" cy="17.500" r="2"/>'],
    ['hammer', 'Hammer', 'tools construction building labour hardware', '<path d="M12 9.500l-7.700 7.700a1.800 1.800 0 0 0 2.500 2.500L14.500 12M9 6.500c2.300-2.700 5.500-3.500 8.500-2.500l-1.700 1.700.7 2.300L20.500 12l-3 3-4-4-2.300-.7z"/>'],
    ['sprout', 'Sprout', 'farm farming crop crops agriculture seeds', '<path d="M12 20.500V11M12 13.500c-4.500 0-7-2.500-7-7 4.500 0 7 2.500 7 7zM12 11.500c0-4 2.500-6.500 7-6.500 0 4-2.500 6.500-7 6.500M7 20.500h10"/>'],
  ]],
  ['Everything else', [
    ['dots', 'Dots', 'other others misc miscellaneous'],
    ['star', 'Star', 'star special treat treats wishlist'],
    ['flag', 'Flag', 'flag goal goals'],
    ['target', 'Target', 'target plan plans'],
    ['smile', 'Smile', 'smile happy me self', '<circle cx="12" cy="12" r="8.500"/><path d="M8.300 14c1.800 2.500 5.600 2.500 7.400 0M9 9.500h.01M15 9.500h.01"/>'],
    ['bell', 'Bell', 'bell reminder', '<path d="M5.500 17C7 15.500 7 13.500 7 11a5 5 0 0 1 10 0c0 2.500 0 4.500 1.500 6zM10.500 20h3M12 6V4"/>'],
    ['clock', 'Clock', 'clock late', '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>'],
    ['calendar', 'Calendar', 'calendar monthly yearly annual', '<path d="M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM4 10.500h16M8.500 3.500V8M15.500 3.500V8"/>'],
    ['umbrella', 'Umbrella', 'umbrella rain emergency emergencies', '<path d="M3.500 12.500a8.500 8.500 0 0 1 17 0zM12 12.500V18a2 2 0 0 0 4 0M12 4V2.500"/>'],
    ['leaf', 'Leaf', 'leaf nature', '<path d="M5 19.500C3.500 10.500 9 4.500 20 4.500c0 10.500-5.500 15-12.500 13M5 19.500c2-4.500 5-7.500 9-9.500"/>'],
  ]],
];

const ALL = ICON_GROUPS.flatMap(([, icons]) => icons);
export const CATEGORY_ICONS = ALL.map(([id]) => id);
export const DRAWINGS = Object.fromEntries(ALL.filter((x) => x[3]).map(([id, , , drawing]) => [id, drawing]));

const FOR_WORD = new Map(ALL.flatMap(([id, , words]) => words.split(' ').map((word) => [word, id])));

// The icon that goes with a name, or null. The first word that has one wins: "Dog food" is a paw.
export function iconFor(name) {
  for (const word of name.toLowerCase().replace(/wi-fi/g, 'wifi').split(/[^\p{L}\p{M}\p{N}]+/u)) {
    if (FOR_WORD.has(word)) return FOR_WORD.get(word);
  }
  return null;
}

// Ready-made categories to start from. Their icons come from their names.
export const IDEAS = {
  expense: ['Snacks', 'Fuel', 'Phone recharge', 'Subscriptions', 'Clothes', 'Pets', 'Gym', 'Travel', 'Gifts', 'Movies', 'Games', 'Sports', 'Haircut', 'Medicine', 'Laundry', 'Internet',
    'Repairs', 'Kids', 'Family', 'Party', 'Festivals', 'Donations', 'Insurance', 'Loan', 'Savings', 'Investments', 'Taxes', 'Furniture', 'Gadgets', 'Beauty'],
  income: ['Freelance', 'Business', 'Bonus', 'Family', 'Prize', 'Selling', 'Dividends', 'Rent', 'Tips', 'Loan'],
};
