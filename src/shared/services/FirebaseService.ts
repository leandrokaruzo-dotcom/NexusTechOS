import { db, getAuthInstance } from '../../firebase';

export class FirebaseService {
  public static getDb() {
    return db;
  }

  public static getAuth() {
    return getAuthInstance();
  }
}
