
require("dotenv").config();

const mongoose = require("mongoose");
const Product = require("./models/Product");

const products = [
    {
        name: "Men's Formal Shirt",
        price: 2800,
        category: "Men",
        description: "Premium formal shirt",
        image: "https://images.unsplash.com/photo-1603252109303-2751441dd157?w=800",
        stock: 20
    },
    {
        name: "Men's Denim Jeans",
        price: 3500,
        category: "Men",
        description: "Classic denim jeans",
        image: "https://images.unsplash.com/photo-1542272604-787c3835535d?w=800",
        stock: 15
    },
    {
        name: "Men's Casual T-Shirt",
        price: 1800,
        category: "Men",
        description: "Premium cotton T-shirt",
        image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800",
        stock: 25
    },
    {
        name: "Men's Polo Shirt",
        price: 2200,
        category: "Men",
        description: "Smart casual polo shirt",
        image: "https://images.unsplash.com/photo-1586790170083-2f9ceadc732d?w=800",
        stock: 18
    },
    {
        name: "Men's Kurta",
        price: 3200,
        category: "Men",
        description: "Elegant traditional kurta",
        image: "https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=800",
        stock: 12
    },
    {
        name: "Men's Hoodie",
        price: 4000,
        category: "Men",
        description: "Comfortable premium hoodie",
        image: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=800",
        stock: 14
    },
    {
        name: "Men's Leather Jacket",
        price: 7500,
        category: "Men",
        description: "Stylish winter jacket",
        image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800",
        stock: 8
    },
    {
        name: "Men's Tracksuit",
        price: 4800,
        category: "Men",
        description: "Sporty tracksuit",
        image: "https://images.unsplash.com/photo-1551488831-00ddcb6c6bd3?w=800",
        stock: 10
    },
    {
        name: "Women's Maxi Dress",
        price: 5200,
        category: "Women",
        description: "Elegant maxi dress",
        image: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=800",
        stock: 10
    },
    {
        name: "Women's Bridal Dress",
        price: 15000,
        category: "Women",
        description: "Premium occasion wear",
        image: "https://images.unsplash.com/photo-1594552072238-b8a33785b261?w=800",
        stock: 5
    },
    {
        name: "Women's Lawn Suit",
        price: 4500,
        category: "Women",
        description: "Beautiful lawn suit",
        image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=800",
        stock: 15
    },
    {
        name: "Women's Abaya",
        price: 5500,
        category: "Women",
        description: "Elegant modest abaya",
        image: "https://images.unsplash.com/photo-1585487000160-6ebcfceb0d03?w=800",
        stock: 10
    },
    {
        name: "Women's Western Top",
        price: 2400,
        category: "Women",
        description: "Trendy western top",
        image: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=800",
        stock: 16
    },
    {
        name: "Women's Denim Jeans",
        price: 3600,
        category: "Women",
        description: "Stylish denim jeans",
        image: "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800",
        stock: 12
    },
    {
        name: "Women's Co-ord Set",
        price: 4900,
        category: "Women",
        description: "Matching co-ord outfit",
        image: "https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?w=800",
        stock: 10
    },
    {
        name: "Kids Party Wear",
        price: 3800,
        category: "Kids",
        description: "Special occasion outfit",
        image: "https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?w=800",
        stock: 10
    },
    {
        name: "Kids Casual Outfit",
        price: 1800,
        category: "Kids",
        description: "Comfortable casual outfit",
        image: "https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?w=800",
        stock: 20
    },
    {
        name: "Baby Romper",
        price: 1500,
        category: "Kids",
        description: "Soft baby romper",
        image: "https://images.unsplash.com/photo-1519689680058-324335c77eba?w=800",
        stock: 15
    },
    {
        name: "Kids Winter Jacket",
        price: 3200,
        category: "Kids",
        description: "Warm winter jacket",
        image: "https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?w=800",
        stock: 10
    }
];

async function createProducts() {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        await Product.deleteMany({});
        await Product.insertMany(products);

        console.log("20 Products Added Successfully!");

    } catch (error) {
        console.log("Error:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

createProducts();
