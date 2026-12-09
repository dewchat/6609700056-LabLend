import 'dotenv/config';
import app = require('./app');

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
    console.log(`LabLend API is running on port ${PORT}`);
});
