#!/bin/bash
# Fix 1: Update executeOnCluster function (lines 84-111)
sed -i '85,110d' client-storage.js
sed -i '84a\
async function executeOnCluster(clusterId, scriptPath, args = []) {\
    const clusterResult = await pool.query('\''SELECT name FROM clusters WHERE id = $1'\'', [clusterId]);\
    if (clusterResult.rows.length === 0) {\
        throw new Error('\''Cluster not found'\'');\
    }\
    const clusterName = clusterResult.rows[0].name;\
    const command = `${scriptPath} ${args.join('\'' '\'')} | /usr/local/bin/ceph-hub ${clusterName} "bash -s"`;\
    const { stdout, stderr } = await execPromise(scriptPath + '\'' '\'' + args.join('\'' '\''));\
    return { stdout, stderr, code: 0 };\
}' client-storage.js

# Fix 2: Fix typo shareame -> shareName on line 516
sed -i '516s/shareame/shareName/' client-storage.js

# Fix 3: Update pools endpoint (lines 217-227)
sed -i '218,226d' client-storage.js
sed -i '217a\
router.get('\''/rbd/pools'\'', async (req, res) => {\
    try {\
        const clusterId = req.currentUser.assigned_cluster_id;\
        const clusterResult = await pool.query('\''SELECT name FROM clusters WHERE id = $1'\'', [clusterId]);\
        if (clusterResult.rows.length === 0) {\
            return res.status(404).json({ error: '\''Cluster not found'\'' });\
        }\
        const clusterName = clusterResult.rows[0].name;\
        const { stdout } = await execPromise(`/usr/local/bin/ceph-hub ${clusterName} "ceph osd pool ls"`);\
        const pools = stdout.trim().split('\''\\n'\'').filter(p => p.length > 0);\
        res.json(pools);\
    } catch (err) {\
        console.error('\''Get pools error:'\'', err);\
        res.status(500).json({ error: err.message });\
    }\
});' client-storage.js

echo "Fixes applied"
