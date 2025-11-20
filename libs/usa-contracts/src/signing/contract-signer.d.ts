import { USAContract } from '../types/contract.types';
export interface ContractSignerConfig {
    name: string;
    email?: string;
    privateKey?: string | Uint8Array;
    publicKey?: string | Uint8Array;
}
export interface SignatureVerificationResult {
    valid: boolean;
    timestamp: number;
    publicKey?: string;
    error?: string;
    details?: {
        contractId: string;
        version: string;
        signer: string;
        signatureAge?: number;
    };
}
export declare class ContractSigner {
    private signer;
    private signerInfo;
    constructor(config: ContractSignerConfig);
    generateKeys(): Promise<{
        publicKey: string;
        privateKey: string;
    }>;
    signContract(contract: USAContract): Promise<USAContract>;
    verifyContract(contract: USAContract): Promise<SignatureVerificationResult>;
    hasValidSignature(contract: USAContract): Promise<boolean>;
    getPublicKey(): string | null;
    getPrivateKey(): string | null;
    private canonicalJSON;
    private hexToBytes;
    private bytesToHex;
}
export declare function createContractSigner(config: ContractSignerConfig): ContractSigner;
export declare function quickSignContract(contract: USAContract, privateKey: string, signerInfo: {
    name: string;
    email?: string;
}): Promise<USAContract>;
export declare function quickVerifyContract(contract: USAContract): Promise<boolean>;
//# sourceMappingURL=contract-signer.d.ts.map