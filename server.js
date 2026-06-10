const express = require('express');
const mysql = require('mysql2');
const app = express();
const PORT = 3000;

app.use(express.static('public'));
app.use(express.json());

// 1. የ MySQL ዳታቤዝ ግንኙነት
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'muba_tech_shop'
});

db.connect((err) => {
    if (err) {
        console.error('ከዳታቤዝ ጋር መገናኘት አልተቻለም:', err);
        return;
    }
    console.log('ከ MySQL ዳታቤዝ ጋር በተሳካ ሁኔታ ተገናኝቷል! 🚀');
});

// 2. ሁሉንም ዕቃዎች ከዳታቤዝ (MySQL) አምጥቶ የሚልክ API (የተስተካከለ 🛠️)
app.get('/api/products', (req, res) => {
    const query = 'SELECT * FROM products';
    db.query(query, (err, results) => {
        if (err) {
            console.error("ዳታቤዝ ላይ ስህተት ተፈጥሯል:", err);
            return res.status(500).json({ message: "ዕቃዎችን ከዳታቤዝ ማምጣት አልተቻለም!" });
        }
        
        // በ phpMyAdmin የገባው የ specs ስትሪንግ ወደ JSON Array እንዲቀየር የማጣሪያ ኮድ
        const formattedResults = results.map(product => {
            let parsedSpecs = [];
            if (product.specs) {
                try {
                    parsedSpecs = typeof product.specs === 'string' ? JSON.parse(product.specs) : product.specs;
                } catch (e) {
                    console.error("specsን parse ማድረግ አልተቻለም:", e);
                    parsedSpecs = [product.specs]; 
                }
            }
            return {
                ...product,
                specs: parsedSpecs
            };
        });

        res.json(formattedResults);
    });
});

// 3. የአንድን ዕቃ ዝርዝር መረጃ በ ID ከዳታቤዝ አምጥቶ የሚልክ API (የተስተካከለ 🛠️)
app.get('/api/products/:id', (req, res) => {
    const productId = parseInt(req.params.id);
    const query = 'SELECT * FROM products WHERE id = ?';
    
    db.query(query, [productId], (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ message: "የዳታቤዝ ስህተት አጋጥሟል!" });
        }
        if (results.length > 0) {
            const product = results[0];
            if (product.specs && typeof product.specs === 'string') {
                try {
                    product.specs = JSON.parse(product.specs);
                } catch (e) {
                    product.specs = [product.specs];
                }
            }
            res.json(product);
        } else {
            res.status(404).json({ message: "ዕቃው አልተገኘም!" });
        }
    });
});

// 4. ለአዲስ ተጠቃሚዎች ምዝገባ (Register)
app.post('/api/register', (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, message: "እባክዎ ኢሜይል እና የይለፍ ቃል ያስገቡ!" });

    const checkQuery = 'SELECT * FROM users WHERE email = ?';
    db.query(checkQuery, [email], (err, results) => {
        if (err) return res.status(500).json({ success: false, message: "የዳታቤዝ ስህተት!" });
        if (results.length > 0) return res.status(400).json({ success: false, message: "ይህ ኢሜይል ከዚህ በፊት ተመዝግቧል!" });

        const insertQuery = 'INSERT INTO users (email, password) VALUES (?, ?)';
        db.query(insertQuery, [email, password], (err, result) => {
            if (err) return res.status(500).json({ success: false, message: "ምዝገባው አልተሳካም!" });
            res.json({ success: true, message: "ምዝገባዎ በተሳካ ሁኔታ በዳታቤዝ ውስጥ ተጠናቋል!" });
        });
    });
});

// 5. ለተጠቃሚዎች መግቢያ (Login)
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    const query = 'SELECT * FROM users WHERE email = ? AND password = ?';
    db.query(query, [email, password], (err, results) => {
        if (err) return res.status(500).json({ success: false, message: "የዳታቤዝ ስህተት!" });
        if (results.length > 0) {
            res.json({ success: true, message: "በተሳካ ሁኔታ ገብተዋል!", user: { email: results[0].email } });
        } else {
            res.status(401).json({ success: false, message: "የገቡት ኢሜይል ወይም የይለፍ ቃል የተሳሳተ ነው!" });
        }
    });
});

// 6. 🛒 የዕቃ መግዣ ማጠናቀቂያ API (Checkout)
app.post('/api/checkout', (req, res) => {
    const { email, cartItems } = req.body;

    if (!email) return res.status(401).json({ success: false, message: "ትዕዛዝ ለመፈጸም እባክዎ መጀመሪያ ይግቡ!" });
    if (!cartItems || cartItems.length === 0) return res.status(400).json({ success: false, message: "ካርትዎ ባዶ ነው!" });

    const insertOrderQuery = 'INSERT INTO orders (user_email, product_name, price) VALUES ?';
    const values = cartItems.map(item => [email, item.name, item.price]);

    db.query(insertOrderQuery, [values], (err, result) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ success: false, message: "ትዕዛዝ ማስፈጸም አልተቻለም። የዳታቤዝ ስህተት!" });
        }
        res.json({ success: true, message: "ትዕዛዝዎ በተሳካ ሁኔታ ተመዝግቧል! ወደ ዳታቤዝ ተጭኗል። 🛒" });
    });
});

app.listen(PORT, () => {
    console.log(`ሰርቨሩ በ http://localhost:${PORT} ላይ በተሳካ ሁኔታ ተነስቷል!`);
});