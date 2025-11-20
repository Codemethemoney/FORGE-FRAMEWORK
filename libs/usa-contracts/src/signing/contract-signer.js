import { Ed25519Signer, hashSHA256 } from '@forge/crypto';
export class ContractSigner {
    signer;
    signerInfo;
    constructor(config) {
        this.signer = new Ed25519Signer();
        this.signerInfo = {
            name: config.name,
            email: config.email,
        };
        if (config.privateKey && config.publicKey) {
            const privateKeyBytes = typeof config.privateKey === 'string'
                ? this.hexToBytes(config.privateKey)
                : config.privateKey;
            const publicKeyBytes = typeof config.publicKey === 'string'
                ? this.hexToBytes(config.publicKey)
                : config.publicKey;
            this.signer.importKeyPair(publicKeyBytes, privateKeyBytes);
        }
        else if (config.publicKey) {
            const publicKeyBytes = typeof config.publicKey === 'string'
                ? this.hexToBytes(config.publicKey)
                : config.publicKey;
            this.signer.importKeyPair(publicKeyBytes);
        }
    }
    async generateKeys() {
        const keyPair = await this.signer.generateKeyPair();
        return {
            publicKey: this.bytesToHex(keyPair.publicKey),
            privateKey: this.bytesToHex(keyPair.privateKey),
        };
    }
    async signContract(contract) {
        if (!this.signer.canSign()) {
            throw new Error('No private key available for signing. Use generateKeys() or import a private key.');
        }
        const { signature: _, contentHash: __, ...metadataWithoutSig } = contract.metadata;
        const contractForSigning = {
            ...contract,
            metadata: metadataWithoutSig,
        };
        const contractJSON = this.canonicalJSON(contractForSigning);
        const contractBytes = new TextEncoder().encode(contractJSON);
        const contentHash = hashSHA256(contractBytes);
        const signature = await this.signer.sign(contractBytes);
        const contractSignature = {
            algorithm: 'Ed25519',
            publicKey: this.bytesToHex(signature.publicKey),
            signature: this.bytesToHex(signature.signature),
            timestamp: signature.timestamp,
            signer: this.signerInfo,
        };
        return {
            ...contract,
            metadata: {
                ...contract.metadata,
                contentHash,
                signature: contractSignature,
            },
        };
    }
    async verifyContract(contract) {
        const timestamp = Date.now();
        if (!contract.metadata.signature) {
            return {
                valid: false,
                timestamp,
                error: 'Contract has no signature',
            };
        }
        const contractSignature = contract.metadata.signature;
        const { signature: _, contentHash: __, ...metadataWithoutSig } = contract.metadata;
        const contractForVerification = {
            ...contract,
            metadata: metadataWithoutSig,
        };
        const contractJSON = this.canonicalJSON(contractForVerification);
        const contractBytes = new TextEncoder().encode(contractJSON);
        if (contract.metadata.contentHash) {
            const actualHash = hashSHA256(contractBytes);
            if (actualHash !== contract.metadata.contentHash) {
                return {
                    valid: false,
                    timestamp,
                    error: 'Content hash mismatch - contract has been modified',
                    details: {
                        contractId: contract.metadata.id,
                        version: contract.metadata.version,
                        signer: contractSignature.signer.name,
                    },
                };
            }
        }
        const ed25519Signature = {
            algorithm: 'Ed25519',
            publicKey: this.hexToBytes(contractSignature.publicKey),
            signature: this.hexToBytes(contractSignature.signature),
            timestamp: contractSignature.timestamp,
        };
        const verifyResult = await this.signer.verify(contractBytes, ed25519Signature);
        const signatureAge = timestamp - contractSignature.timestamp;
        return {
            valid: verifyResult.valid,
            timestamp,
            publicKey: contractSignature.publicKey,
            error: verifyResult.error,
            details: {
                contractId: contract.metadata.id,
                version: contract.metadata.version,
                signer: contractSignature.signer.name,
                signatureAge,
            },
        };
    }
    async hasValidSignature(contract) {
        const result = await this.verifyContract(contract);
        return result.valid;
    }
    getPublicKey() {
        return this.signer.exportPublicKey();
    }
    getPrivateKey() {
        return this.signer.exportPrivateKey();
    }
    canonicalJSON(obj) {
        if (obj === null || typeof obj !== 'object') {
            return JSON.stringify(obj);
        }
        const sortKeys = (item) => {
            if (item === null || typeof item !== 'object') {
                return item;
            }
            if (Array.isArray(item)) {
                return item.map(sortKeys);
            }
            const sorted = {};
            Object.keys(item).sort().forEach(key => {
                sorted[key] = sortKeys(item[key]);
            });
            return sorted;
        };
        return JSON.stringify(sortKeys(obj), null, 2);
    }
    hexToBytes(hex) {
        const cleaned = hex.replace(/^0x/, '');
        if (cleaned.length % 2 !== 0) {
            throw new Error('Invalid hex string length');
        }
        const bytes = new Uint8Array(cleaned.length / 2);
        for (let i = 0; i < cleaned.length; i += 2) {
            bytes[i / 2] = parseInt(cleaned.slice(i, i + 2), 16);
        }
        return bytes;
    }
    bytesToHex(bytes) {
        return Array.from(bytes)
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
    }
}
export function createContractSigner(config) {
    return new ContractSigner(config);
}
export async function quickSignContract(contract, privateKey, signerInfo) {
    const signer = new Ed25519Signer();
    signer.importFromHex('0'.repeat(64), privateKey);
    await signer.generateKeyPair();
    signer.importFromHex('0'.repeat(64), privateKey);
    const contractSigner = new ContractSigner({
        name: signerInfo.name,
        email: signerInfo.email,
        privateKey,
        publicKey: signer.exportPublicKey() || undefined,
    });
    return contractSigner.signContract(contract);
}
export async function quickVerifyContract(contract) {
    if (!contract.metadata.signature) {
        return false;
    }
    const signer = new ContractSigner({
        name: 'Verifier',
        publicKey: contract.metadata.signature.publicKey,
    });
    const result = await signer.verifyContract(contract);
    return result.valid;
}
