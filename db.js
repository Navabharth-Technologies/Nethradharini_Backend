const sql = require('mssql');
require('dotenv').config();

const dbConfig = {
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD || 'Sql@123456',
  server: process.env.DB_SERVER || 'localhost',
  database: process.env.DB_NAME || 'Nethradharini_App',
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
};

let poolPromise = null;

async function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(dbConfig)
      .connect()
      .then(async (pool) => {
        console.log('Connected to MS SQL Server:', dbConfig.database);
        await ensureTables(pool);
        return pool;
      })
      .catch((err) => {
        poolPromise = null;
        throw err;
      });
  }
  return poolPromise;
}

async function ensureTables(pool) {
  await pool.request().query(`
    IF OBJECT_ID('dbo.Videos', 'U') IS NULL
    BEGIN
      CREATE TABLE dbo.Videos (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        Title NVARCHAR(255) NOT NULL,
        Category NVARCHAR(100) NOT NULL DEFAULT 'HOSPITAL',
        FileName NVARCHAR(255) NULL,
        FileUrl NVARCHAR(1000) NOT NULL,
        NormalizedVolume FLOAT NOT NULL DEFAULT 1.0,
        DisplayOrder INT NOT NULL DEFAULT 0,
        IsActive BIT NOT NULL DEFAULT 1,
        CreatedAt DATETIME2 NOT NULL DEFAULT GETDATE()
      );
    END

    IF OBJECT_ID('dbo.HospitalInfo', 'U') IS NULL
    BEGIN
      CREATE TABLE dbo.HospitalInfo (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        SectionKey NVARCHAR(100) NOT NULL UNIQUE,
        Title NVARCHAR(255) NOT NULL,
        Content NVARCHAR(MAX) NOT NULL,
        UpdatedAt DATETIME2 NOT NULL DEFAULT GETDATE()
      );
    END
  `);

  const countResult = await pool.request().query('SELECT COUNT(*) AS cnt FROM dbo.Videos');
  if (countResult.recordset[0].cnt === 0) {
    await pool.request().query(`
      INSERT INTO dbo.Videos (Title, Category, FileName, FileUrl, NormalizedVolume, DisplayOrder)
      VALUES
        ('Grand Inauguration Day', 'HOSPITAL EVENT', 'Grand inauguration day.mp4', '/assets/images/Grand inauguration day.mp4', 1.0, 1),
        ('Nethradharini — Part 2', 'FACILITY TOUR', 'Nethradharani Part 2 (1).mp4', '/assets/images/Nethradharani Part 2 (1).mp4', 1.0, 2),
        ('Nethradharini Free Eye Check-Up Camp', 'COMMUNITY CARE', 'NETHRADHARINI  FREE EYE CHECK-UP CAMP.mp4', '/assets/images/NETHRADHARINI  FREE EYE CHECK-UP CAMP.mp4', 1.0, 3),
        ('Operation Theatre Precision', 'SURGICAL CARE', 'OT VIDEO-_1.mp4', '/assets/images/OT VIDEO-_1.mp4', 1.0, 4),
        ('Patient Testimonial 1', 'TESTIMONIAL', 'Testimonial 1.mp4', '/assets/images/Testimonial 1.mp4', 1.0, 5),
        ('Patient Testimonial 2', 'TESTIMONIAL', 'Testimonial 2.mp4', '/assets/images/Testimonial 2.mp4', 1.0, 6);
    `);
    console.log('Seeded 6 default videos into dbo.Videos');
  }
}

module.exports = { sql, getPool };
