/**
 * Production-safe catalog loader: upserts categories, medicines and templates by slug.
 * Never deletes anything and never creates accounts or orders, so it can be run
 * against a live database (including NODE_ENV=production) to add or update catalog items.
 *
 *   npm run seed:catalog
 *
 * Existing medicines keep their orderCount; name/price/details are updated from seed/data/catalog.js.
 */
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { Category, Medicine, Template } from '../models/index.js';
import { categories, medicines, templates } from '../seed/data/catalog.js';

export async function seedCatalog({ log = console.log } = {}) {
  const cat = await Category.bulkWrite(
    categories.map((c) => ({ updateOne: { filter: { slug: c.slug }, update: { $set: c }, upsert: true } }))
  );
  const catBySlug = new Map((await Category.find().lean()).map((c) => [c.slug, c._id]));

  const med = await Medicine.bulkWrite(
    medicines.map(({ categorySlug, ...m }) => {
      const category = catBySlug.get(categorySlug);
      if (!category) throw new Error(`Unknown category ${categorySlug} for ${m.slug}`);
      if (m.sellingPrice > m.mrp) throw new Error(`Selling price above MRP for ${m.slug}`);
      return { updateOne: { filter: { slug: m.slug }, update: { $set: { ...m, category } }, upsert: true } };
    })
  );
  const medBySlug = new Map((await Medicine.find().select('slug').lean()).map((m) => [m.slug, m._id]));

  const tpl = await Template.bulkWrite(
    templates.map((t) => ({
      updateOne: {
        filter: { slug: t.slug },
        update: {
          $set: {
            ...t,
            items: t.items.map(([slug, quantity]) => {
              const medicine = medBySlug.get(slug);
              if (!medicine) throw new Error(`Template ${t.slug} references unknown medicine ${slug}`);
              return { medicine, quantity };
            }),
          },
        },
        upsert: true,
      },
    }))
  );

  const summary = {
    categories: { added: cat.upsertedCount, updated: cat.modifiedCount },
    medicines: { added: med.upsertedCount, updated: med.modifiedCount },
    templates: { added: tpl.upsertedCount, updated: tpl.modifiedCount },
  };
  log('Catalog sync:', JSON.stringify(summary));
  return summary;
}

if (process.argv[1]?.endsWith('seed-catalog.js')) {
  try {
    await connectDB(env.MONGODB_URI);
    await seedCatalog();
  } catch (err) {
    console.error('Catalog sync failed:', err.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}
