// Add / update the store's products. SAFE: it never deletes anything.
//
// - Products are matched by name.
// - Existing products keep their id and current stock (so old orders still work);
//   their price, image, description, sizes etc. are updated.
// - Missing products are created with the stock listed below.
//
// Usage: npm run seed

require("dotenv").config({ path: process.env.ENV_FILE || ".env", quiet: true });

const mongoose = require("mongoose");
const Product = require("./models/product");

const img = (id) => `https://images.unsplash.com/photo-${id}?w=800&q=75`;

const MEN = ["S", "M", "L", "XL"];
const WOMEN = ["XS", "S", "M", "L"];
const KIDS = ["2-3Y", "4-5Y", "6-7Y", "8-9Y"];
const BABY = ["0-6M", "6-12M", "12-18M"];

const products = [
    // ------------------------------ MEN (13) ------------------------------
    { name: "Men's Formal Shirt", category: "Men", price: 2800, oldPrice: 3400, stock: 20, sizes: MEN, rating: 4.6,
      description: "Premium cotton formal shirt with a crisp collar, perfect for office and events.",
      image: img("1603252109303-2751441dd157") },
    { name: "Men's Denim Jeans", category: "Men", price: 3500, stock: 15, sizes: ["30", "32", "34", "36"], rating: 4.5,
      description: "Classic slim-fit denim jeans with a comfortable stretch.",
      image: img("1542272604-787c3835535d") },
    { name: "Men's Casual T-Shirt", category: "Men", price: 1800, stock: 25, sizes: MEN, rating: 4.4,
      description: "Soft 100% cotton crew-neck T-shirt for everyday wear.",
      image: img("1521572163474-6864f9cf17ab") },
    { name: "Men's Polo Shirt", category: "Men", price: 2200, stock: 18, sizes: MEN, rating: 4.3,
      description: "Smart casual polo shirt in breathable pique cotton.",
      image: img("1586790170083-2f9ceadc732d") },
    { name: "Men's Kurta", category: "Men", price: 3200, oldPrice: 3900, stock: 12, sizes: MEN, rating: 4.8,
      description: "Elegant traditional kurta, ideal for Eid and festive occasions.",
      image: img("1598033129183-c4f50c736f10") },
    { name: "Men's Hoodie", category: "Men", price: 4000, stock: 14, sizes: MEN, rating: 4.6,
      description: "Warm fleece-lined hoodie with a relaxed fit.",
      image: img("1556821840-3a63f95609a7") },
    { name: "Men's Leather Jacket", category: "Men", price: 7500, oldPrice: 9000, stock: 8, sizes: MEN, rating: 4.9,
      description: "Stylish genuine-leather biker jacket for winter.",
      image: img("1551028719-00167b16eac5") },
    { name: "Men's Tracksuit", category: "Men", price: 4800, stock: 10, sizes: MEN, rating: 4.4,
      description: "Sporty two-piece tracksuit for the gym or weekends.",
      image: img("1551488831-00ddcb6c6bd3") },
    { name: "Men's Navy Two-Piece Suit", category: "Men", price: 14500, oldPrice: 17000, stock: 6, sizes: ["38", "40", "42", "44"], rating: 4.9, newArrival: true,
      description: "Tailored slim-fit navy suit for weddings and formal events.",
      image: img("1617137968427-85924c800a22") },
    { name: "Men's Checked Three-Piece Suit", category: "Men", price: 16500, stock: 5, sizes: ["38", "40", "42", "44"], rating: 4.8, newArrival: true,
      description: "Classic blue checked three-piece suit with waistcoat.",
      image: img("1594938298603-c8148c4dae35") },
    { name: "Men's Bomber Jacket", category: "Men", price: 5200, stock: 12, sizes: MEN, rating: 4.5, newArrival: true,
      description: "Lightweight rust-brown bomber jacket with ribbed cuffs.",
      image: img("1591047139829-d91aecb6caea") },
    { name: "Men's Khaki Chinos", category: "Men", price: 2900, stock: 18, sizes: ["30", "32", "34", "36"], rating: 4.3,
      description: "Comfortable stretch chinos that pair with anything.",
      image: img("1473966968600-fa801b869a1a") },
    { name: "Men's Denim Jacket", category: "Men", price: 4600, oldPrice: 5500, stock: 9, sizes: MEN, rating: 4.6,
      description: "Rugged dark-wash denim jacket with a corduroy collar.",
      image: img("1611312449408-fcece27cdbb7") },

    // ----------------------------- WOMEN (13) -----------------------------
    { name: "Women's Maxi Dress", category: "Women", price: 5200, stock: 10, sizes: WOMEN, rating: 4.7,
      description: "Flowing floor-length maxi dress for summer evenings.",
      image: img("1595777457583-95e059d581b8") },
    { name: "Women's Bridal Dress", category: "Women", price: 15000, oldPrice: 18500, stock: 5, sizes: WOMEN, rating: 4.9,
      description: "Premium hand-finished occasion wear for brides and weddings.",
      image: img("1594552072238-b8a33785b261") },
    { name: "Women's Lawn Suit", category: "Women", price: 4500, stock: 15, sizes: WOMEN, rating: 4.6,
      description: "Beautiful printed three-piece lawn suit, soft and breathable.",
      image: img("1610030469983-98e550d6193c") },
    { name: "Women's Abaya", category: "Women", price: 5500, stock: 10, sizes: ["52", "54", "56", "58"], rating: 4.7,
      description: "Elegant modest abaya in flowing nida fabric.",
      image: img("1585487000160-6ebcfceb0d03") },
    { name: "Women's Western Top", category: "Women", price: 2400, stock: 16, sizes: WOMEN, rating: 4.3,
      description: "Trendy western top that works for college or brunch.",
      image: img("1483985988355-763728e1935b") },
    { name: "Women's Denim Jeans", category: "Women", price: 3600, stock: 12, sizes: ["26", "28", "30", "32"], rating: 4.4,
      description: "High-waist stretch denim jeans with a flattering fit.",
      image: img("1541099649105-f69ad21f3246") },
    { name: "Women's Co-ord Set", category: "Women", price: 4900, oldPrice: 5800, stock: 10, sizes: WOMEN, rating: 4.5,
      description: "Matching two-piece co-ord outfit, effortlessly stylish.",
      image: img("1485230895905-ec40ba36b9bc") },
    { name: "Women's Floral Midi Dress", category: "Women", price: 4200, stock: 14, sizes: WOMEN, rating: 4.6, newArrival: true,
      description: "Bright red floral midi dress with a belted waist.",
      image: img("1572804013309-59a88b7e92f1") },
    { name: "Women's Denim Shirt Dress", category: "Women", price: 3900, stock: 12, sizes: WOMEN, rating: 4.4, newArrival: true,
      description: "Button-front denim shirt dress for a casual chic look.",
      image: img("1591369822096-ffd140ec948f") },
    { name: "Women's Off-Shoulder Evening Gown", category: "Women", price: 9800, oldPrice: 11500, stock: 6, sizes: WOMEN, rating: 4.8, newArrival: true,
      description: "Rich plum velvet off-shoulder gown for formal evenings.",
      image: img("1566174053879-31528523f8ae") },
    { name: "Women's Satin Halter Jumpsuit", category: "Women", price: 6200, stock: 8, sizes: WOMEN, rating: 4.5,
      description: "Teal satin halter-neck jumpsuit with wide legs.",
      image: img("1495385794356-15371f348c31") },
    { name: "Women's Knitted Poncho", category: "Women", price: 2900, stock: 15, sizes: ["Free Size"], rating: 4.3,
      description: "Cosy hand-knitted poncho with fringe detailing.",
      image: img("1434389677669-e08b4cac3105") },
    { name: "Women's Embroidered Blouse", category: "Women", price: 3300, stock: 13, sizes: WOMEN, rating: 4.5,
      description: "White cotton blouse with delicate floral embroidery.",
      image: img("1564257631407-4deb1f99d992") },

    // ------------------------------ KIDS (12) -----------------------------
    { name: "Kids Party Wear", category: "Kids", price: 3800, stock: 10, sizes: KIDS, rating: 4.7,
      description: "Smart cardigan and shorts set for special occasions.",
      image: img("1519238263530-99bdd11df2ea") },
    { name: "Kids Casual Outfit", category: "Kids", price: 1800, stock: 20, sizes: KIDS, rating: 4.4,
      description: "Comfortable checked shirt and denim outfit for everyday play.",
      image: img("1514090458221-65bb69cf63e6") },
    { name: "Baby Romper", category: "Kids", price: 1500, stock: 15, sizes: BABY, rating: 4.6,
      description: "Soft cotton baby romper, gentle on delicate skin.",
      image: img("1519689680058-324335c77eba") },
    { name: "Kids Winter Jacket", category: "Kids", price: 3200, oldPrice: 3900, stock: 10, sizes: KIDS, rating: 4.8,
      description: "Warm hooded winter jacket in bright mustard yellow.",
      image: img("1503919545889-aef636e10ad4") },
    { name: "Kids Cotton T-Shirt", category: "Kids", price: 900, stock: 30, sizes: KIDS, rating: 4.3, newArrival: true,
      description: "Basic white cotton tee - a wardrobe essential.",
      image: img("1622290291468-a28f7a7dc6a8") },
    { name: "Boys Red Polo Tee", category: "Kids", price: 1200, stock: 22, sizes: KIDS, rating: 4.4,
      description: "Bright red polo T-shirt for playful summer days.",
      image: img("1471286174890-9c112ffca5b4") },
    { name: "Baby Bear Hooded Onesie", category: "Kids", price: 2100, oldPrice: 2600, stock: 12, sizes: BABY, rating: 4.9, newArrival: true,
      description: "Snuggly knitted onesie with cute bear ears.",
      image: img("1522771930-78848d9293e8") },
    { name: "Boys Track Jacket", category: "Kids", price: 2700, stock: 14, sizes: KIDS, rating: 4.5,
      description: "Sporty zip-up track jacket for active kids.",
      image: img("1596870230751-ebdfce98ec42") },
    { name: "Girls Polka Dot Dress", category: "Kids", price: 2300, stock: 16, sizes: KIDS, rating: 4.7, newArrival: true,
      description: "Sweet polka dot dress with puff sleeves.",
      image: img("1518831959646-742c3a14ebf7") },
    { name: "Girls Denim Dungarees", category: "Kids", price: 2500, stock: 12, sizes: KIDS, rating: 4.5,
      description: "Durable denim dungarees with adjustable straps.",
      image: img("1555009393-f20bdb245c4d") },
    { name: "Boys Henley Shirt", category: "Kids", price: 1600, stock: 18, sizes: KIDS, rating: 4.3,
      description: "Soft long-sleeve henley shirt in a neutral shade.",
      image: img("1503944583220-79d8926ad5e2") },
    { name: "Girls Denim Jacket", category: "Kids", price: 2900, oldPrice: 3400, stock: 10, sizes: KIDS, rating: 4.6,
      description: "Classic light-wash denim jacket for little fashionistas.",
      image: img("1519457431-44ccd64a579b") }
];

async function seedProducts() {
    try {
        if (!process.env.MONGO_URI) {
            throw new Error("MONGO_URI is missing in .env");
        }

        await mongoose.connect(process.env.MONGO_URI, { dbName: process.env.MONGO_DB_NAME || "fashionmall" });

        let created = 0;
        let updated = 0;

        for (const { stock, ...fields } of products) {
            const update = {
                $set: { newArrival: false, ...fields },
                $setOnInsert: { stock }
            };

            // No sale price listed -> remove any old one
            if (fields.oldPrice === undefined) {
                update.$unset = { oldPrice: "" };
            }

            const result = await Product.updateOne(
                { name: fields.name },
                update,
                { upsert: true, runValidators: true }
            );

            if (result.upsertedCount) created++;
            else updated++;
        }

        const counts = await Product.aggregate([{ $group: { _id: "$category", n: { $sum: 1 } } }]);

        console.log(`Done: ${created} added, ${updated} updated.`);
        console.log("Products per category:", counts.map((c) => `${c._id}: ${c.n}`).join(", "));

    } catch (error) {
        console.error("Error:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}

seedProducts();
