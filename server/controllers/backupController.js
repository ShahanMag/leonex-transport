const { Readable } = require('stream');
const mongoose = require('mongoose');
const archiver = require('archiver');

const { EJSON } = mongoose.mongo.BSON;

const RESTORE_NOTES = (dbName, collections) => `Database backup: ${dbName}
Created: ${new Date().toISOString()}

One file per collection, in MongoDB Extended JSON, one document per line
(the same format as mongoexport). ObjectId and Date values keep their types,
so links between collections (load_id, company_id, ...) still work after a restore.

Collections: ${collections.join(', ')}

Restore (unzip first, then run in the unzipped folder):

  for f in *.json; do
    mongoimport --uri "<MONGODB_URI>" --collection "\${f%.json}" --file "$f" --drop
  done

--drop replaces each collection with the backup. Leave it out to add the documents
to a collection that already exists (documents with an _id that is already there
are skipped as duplicates).

Indexes (e.g. the unique rental_code index) are rebuilt by the app on its next start.
`;

// One collection as NDJSON, read lazily so only one cursor is open at a time
const collectionStream = (collection) =>
  Readable.from(
    (async function* () {
      for await (const doc of collection.find({})) {
        yield EJSON.stringify(doc, { relaxed: true }) + '\n';
      }
    })()
  );

/**
 * GET /api/backup/download
 * Streams a zip with every collection of the database. Admin / superadmin only.
 */
exports.downloadBackup = async (req, res) => {
  if (!['admin', 'superadmin'].includes(req.user?.role)) {
    return res.status(403).json({ message: 'Only an admin can download a database backup' });
  }

  try {
    const db = mongoose.connection.db;
    const collections = (await db.listCollections({}, { nameOnly: true }).toArray())
      .map((c) => c.name)
      .filter((name) => !name.startsWith('system.'))
      .sort();

    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const fileName = `${db.databaseName}-backup-${stamp}.zip`;

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');

    const archive = archiver('zip', { zlib: { level: 9 } });
    archive.on('warning', (err) => console.warn('Backup warning:', err));
    archive.on('error', (err) => {
      console.error('Backup error:', err);
      res.destroy(err);
    });
    archive.pipe(res);

    archive.append(RESTORE_NOTES(db.databaseName, collections), { name: 'README.txt' });
    for (const name of collections) {
      archive.append(collectionStream(db.collection(name)), { name: `${name}.json` });
    }

    await archive.finalize();
  } catch (error) {
    console.error('Backup failed:', error);
    if (!res.headersSent) {
      res.status(500).json({ message: 'Failed to create backup', error: error.message });
    } else {
      res.destroy(error);
    }
  }
};
