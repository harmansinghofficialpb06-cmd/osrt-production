# OSRT Group of Companies - Deployment Guide

This guide covers how to deploy the OSRT Production-Ready site to **Render.com**.

## STEP 1: Create GitHub repository
1. Go to [GitHub](https://github.com) and log in.
2. Create a new repository named `osrt-website` (Private or Public).

## STEP 2: Upload project
Open your terminal and navigate to the production-ready directory:
```bash
cd ~/Desktop/OSRT_PRODUCTION_READY
```

## STEP 3: Push code
Execute the following commands to push the project to your new repository:
```bash
git init
git add .
git commit -m "Production Ready"
git branch -M main
git remote add origin YOUR_GITHUB_REPO_URL
git push -u origin main
```

## STEP 4: Create Render Web Service
1. Log in to [Render](https://render.com).
2. Click **New +** and select **Web Service**.
3. Connect your GitHub account and select the `osrt-website` repository.
4. Set the following configuration:
   - **Environment**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`

## STEP 5: Configure Environment Variables
In the Render Web Service dashboard, go to the **Environment** tab and add:
- `NODE_ENV`: `production`
- `PORT`: `3000` (Render will automatically override this, but it's good practice)
- `ADMIN_USER`: `admin` (or your preferred admin username)
- `ADMIN_PASSWORD_HASH`: *(Generate a bcrypt hash of your secure password)*
- `SESSION_SECRET`: *(Set a strong randomized string)*

## STEP 6: Verify deployment
Once the deployment finishes, click on your `.onrender.com` URL to view the live website. Check all major pages (Home, About, Services, Gallery, Contact) to ensure they are loading correctly.

## STEP 7: Connect custom domain
1. Go to the **Settings** of your Render Web Service.
2. Scroll to **Custom Domains** and add `osrtgroup.com`.
3. Follow the DNS instructions to add the required `CNAME` or `A` records to your domain registrar.

## STEP 8: Verify SSL certificate
Render automatically provisions a free TLS/SSL certificate. After your DNS propagates, visit `https://osrtgroup.com` to verify the secure connection lock.

## STEP 9: Verify forms
Go to your **Contact** page and submit a test message. Then, log in to the admin panel at `/admin.html` to confirm the lead was saved successfully.

## STEP 10: Verify database
In the admin panel, test adding a new gallery image or an award to ensure SQLite write operations are working smoothly with Render's disk structure (if using a Render persistent disk, ensure `data/` and `uploads/` directories are mapped as persistent disks).
