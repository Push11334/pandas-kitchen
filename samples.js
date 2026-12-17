// Added once, the first time the book is opened. Delete them from inside the site.
export const samples = () => {
  const now = Date.now();
  const base = { status: 'saved', sample: true, featured: true, video: null, cover: 0 };
  return [{
    ...base, id: 'sample-masala-chai', created: now, updated: now,
    title: 'Masala chai', desc: 'Strong, milky tea simmered with fresh ginger and whole spices.',
    category: 'Drinks', prep: 5, cook: 10, serves: 2, spice: 'None',
    photos: [{ site: 'assets/sample-chai.svg' }],
    ingredients: [['1 cup', 'water'], ['1 cup', 'whole milk'], ['2 tsp', 'loose black tea'], ['1 inch', 'fresh ginger, crushed'], ['3', 'green cardamom pods, cracked'], ['2', 'cloves'], ['1 small', 'cinnamon stick'], ['2 tsp', 'sugar, or to taste']].map(([amount, item]) => ({ amount, item })),
    steps: ['Put the water, ginger, cardamom, cloves and cinnamon in a small pot. Bring to a boil and simmer for 3 minutes.', 'Add the tea and simmer for 1 minute.', 'Pour in the milk and add the sugar. Bring it up to a boil, watching closely so it does not spill over.', 'Lower the heat and simmer for 2 to 3 minutes, until the colour is a deep caramel.', 'Strain into cups and serve hot.'],
    notes: 'This is a sample recipe. Family stories, tips and swaps go here.',
  }, {
    ...base, id: 'sample-aloo-paratha', created: now - 1, updated: now - 1,
    title: 'Aloo paratha', desc: 'Soft whole wheat flatbread stuffed with spiced potato, cooked in ghee.',
    category: 'Breads', prep: 40, cook: 25, serves: 3, spice: 'Medium',
    photos: [{ site: 'assets/sample-paratha.svg' }],
    ingredients: [['2 cups', 'atta (whole wheat flour), plus extra for rolling'], ['3/4 cup', 'water, about'], ['3 medium', 'potatoes, boiled and cooled'], ['1', 'green chilli, finely chopped'], ['1 tsp', 'ginger, grated'], ['1 tsp', 'ground cumin'], ['1/2 tsp', 'garam masala'], ['1/2 tsp', 'amchur (dried mango powder)'], ['2 tbsp', 'fresh coriander, chopped'], ['1 tsp', 'salt, divided'], ['3 tbsp', 'ghee, for cooking']].map(([amount, item]) => ({ amount, item })),
    steps: ['Mix the atta with half the salt. Add the water a little at a time and knead into a soft dough. Cover and rest for 20 minutes.', 'Mash the potatoes until smooth. Mix in the chilli, ginger, spices, coriander and the rest of the salt.', 'Divide the dough and the filling into 6 balls each.', 'Roll a ball of dough into a small circle, place the filling in the middle, pinch the edges closed and flatten.', 'Dust with flour and roll gently into a 7 inch circle.', 'Cook on a hot tawa for about 2 minutes a side, brushing with ghee, until golden spots appear.', 'Serve hot with yogurt and achaar.'],
    notes: 'This is a sample recipe. If the filling leaks, the potatoes are usually too wet, so let them cool completely first.',
  }];
};
